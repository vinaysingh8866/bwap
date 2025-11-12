// Markdown-aware text chunker for RAG ingestion
import { createHash } from 'crypto';
import { encoding_for_model } from '@dqbd/tiktoken';
import { ChunkConfig, EmbeddedChunk } from './types';

// Get encoder for cl100k_base (used by GPT-3.5/4)
const encoder = encoding_for_model('gpt-3.5-turbo');

const DEFAULT_CONFIG: Required<ChunkConfig> = {
  maxTokens: 1200,
  overlapRatio: 0.2,
  minChunkSize: 100,
};

/**
 * Count tokens in text using cl100k_base encoding (GPT-3.5/4)
 */
function countTokens(text: string): number {
  return encoder.encode(text).length;
}

/**
 * Generate a stable ID for a chunk using SHA-1
 */
function generateChunkId(text: string): string {
  return createHash('sha1').update(text.trim()).digest('hex').substring(0, 12);
}

/**
 * Extract headings hierarchy from Markdown content
 */
function extractHeadings(content: string, position: number): string[] {
  const headings: string[] = [];
  const lines = content.substring(0, position).split('\n');

  let h1 = '';
  let h2 = '';
  let h3 = '';

  for (const line of lines) {
    if (line.startsWith('# ')) {
      h1 = line.substring(2).trim();
      h2 = '';
      h3 = '';
    } else if (line.startsWith('## ')) {
      h2 = line.substring(3).trim();
      h3 = '';
    } else if (line.startsWith('### ')) {
      h3 = line.substring(4).trim();
    }
  }

  if (h1) headings.push(h1);
  if (h2) headings.push(h2);
  if (h3) headings.push(h3);

  return headings;
}

/**
 * Clean and normalize Markdown text
 */
function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n') // Normalize line endings
    .replace(/\n{3,}/g, '\n\n') // Collapse excessive newlines
    .replace(/\s+$/gm, '') // Trim trailing spaces
    .trim();
}

/**
 * Split content by major sections (H1/H2 headings)
 */
function splitBySections(content: string): Array<{ text: string; start: number }> {
  const sections: Array<{ text: string; start: number }> = [];
  const lines = content.split('\n');

  let currentSection = '';
  let sectionStart = 0;
  let currentPos = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isHeading = line.match(/^#{1,2}\s+/);

    if (isHeading && currentSection) {
      // Save previous section
      sections.push({ text: currentSection.trim(), start: sectionStart });
      currentSection = line + '\n';
      sectionStart = currentPos;
    } else {
      currentSection += line + '\n';
    }

    currentPos += line.length + 1; // +1 for newline
  }

  // Don't forget the last section
  if (currentSection.trim()) {
    sections.push({ text: currentSection.trim(), start: sectionStart });
  }

  return sections;
}

/**
 * Create overlapping windows from text
 */
function createWindows(
  text: string,
  maxTokens: number,
  overlapRatio: number,
  minChunkSize: number
): string[] {
  const chunks: string[] = [];
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];

  let currentChunk = '';
  let currentTokens = 0;
  const overlapTokens = Math.floor(maxTokens * overlapRatio);

  for (const sentence of sentences) {
    const sentenceTokens = countTokens(sentence);

    if (currentTokens + sentenceTokens > maxTokens) {
      if (currentTokens >= minChunkSize) {
        chunks.push(currentChunk.trim());

        // Create overlap by keeping last part of current chunk
        const words = currentChunk.split(/\s+/);
        let overlapChunk = '';
        let overlapCount = 0;

        for (let i = words.length - 1; i >= 0 && overlapCount < overlapTokens; i--) {
          const word = words[i];
          overlapChunk = word + ' ' + overlapChunk;
          overlapCount += countTokens(word) + 1;
        }

        currentChunk = overlapChunk + sentence;
        currentTokens = countTokens(currentChunk);
      } else {
        currentChunk += ' ' + sentence;
        currentTokens += sentenceTokens;
      }
    } else {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
      currentTokens += sentenceTokens;
    }
  }

  // Add remaining chunk
  if (currentTokens >= minChunkSize) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

/**
 * Chunk a Markdown file into overlapping text windows
 */
export function chunkMarkdown(
  content: string,
  filePath: string,
  repo: string,
  config: ChunkConfig = {}
): Omit<EmbeddedChunk, 'embedding'>[] {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const normalizedContent = normalizeText(content);

  // Skip empty or tiny files
  if (countTokens(normalizedContent) < cfg.minChunkSize) {
    return [];
  }

  const chunks: Omit<EmbeddedChunk, 'embedding'>[] = [];
  const sections = splitBySections(normalizedContent);

  for (const section of sections) {
    const windows = createWindows(
      section.text,
      cfg.maxTokens,
      cfg.overlapRatio,
      cfg.minChunkSize
    );

    for (let i = 0; i < windows.length; i++) {
      const text = windows[i];
      const headings = extractHeadings(normalizedContent, section.start);

      // Build GitHub blob URL
      const [org, repoName] = repo.split('/');
      const githubUrl = `https://github.com/${repo}/blob/main/${filePath}`;

      chunks.push({
        id: generateChunkId(text),
        text,
        metadata: {
          repo,
          filePath,
          headings,
          url: githubUrl,
          chunkIndex: i,
          totalChunks: windows.length,
        },
      });
    }
  }

  return chunks;
}

/**
 * Deduplicate chunks by content hash
 */
export function deduplicateChunks(
  chunks: Omit<EmbeddedChunk, 'embedding'>[]
): Omit<EmbeddedChunk, 'embedding'>[] {
  const seen = new Set<string>();
  const deduplicated: Omit<EmbeddedChunk, 'embedding'>[] = [];

  for (const chunk of chunks) {
    if (!seen.has(chunk.id)) {
      seen.add(chunk.id);
      deduplicated.push(chunk);
    }
  }

  return deduplicated;
}