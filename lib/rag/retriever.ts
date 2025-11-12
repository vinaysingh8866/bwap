// Vector search retriever for Polkadot documentation
import { embedText, cosineSimilarity, getModelId } from './embed';
import { downloadManifest, downloadShards } from './store';
import { EmbeddedChunk, SearchResult } from './types';

/**
 * Configuration for retrieval
 */
export interface RetrieveConfig {
  k?: number; // Number of results to return (default: 5)
  repos?: string[]; // Filter by specific repositories
  scoreThreshold?: number; // Minimum similarity score (default: 0.5)
  maxTokens?: number; // Maximum tokens in combined context (default: 2000)
}

/**
 * Search for relevant documents using cosine similarity
 */
export async function searchDocs(
  query: string,
  config: RetrieveConfig = {}
): Promise<SearchResult[]> {
  const {
    k = 5,
    repos,
    scoreThreshold = 0.5,
    maxTokens = 2000,
  } = config;

  // Get the default model ID
  const modelId = getModelId();

  // Download manifest
  const manifest = await downloadManifest(modelId);
  if (!manifest) {
    console.warn('No manifest found for model:', modelId);
    return [];
  }

  // Download shards (filtered by repos if specified)
  const chunks = await downloadShards(manifest, repos);
  if (chunks.length === 0) {
    console.warn('No chunks found for repos:', repos || 'all');
    return [];
  }

  // Embed the query
  const queryEmbedding = await embedText(query);

  // Calculate similarity scores for all chunks
  const scoredChunks = chunks.map(chunk => ({
    chunk,
    score: cosineSimilarity(queryEmbedding, chunk.embedding),
  }));

  // Filter by threshold and sort by score
  const topChunks = scoredChunks
    .filter(item => item.score >= scoreThreshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, k * 2); // Get more than k for token limiting

  // Convert to search results with token limiting
  const results: SearchResult[] = [];
  let totalTokens = 0;

  for (const { chunk, score } of topChunks) {
    // Approximate token count (rough estimate)
    const chunkTokens = Math.ceil(chunk.text.length / 4);

    if (totalTokens + chunkTokens > maxTokens && results.length > 0) {
      break;
    }

    results.push({
      text: chunk.text,
      url: chunk.metadata.url,
      repo: chunk.metadata.repo,
      score,
      filePath: chunk.metadata.filePath,
      headings: chunk.metadata.headings,
    });

    totalTokens += chunkTokens;

    if (results.length >= k) {
      break;
    }
  }

  return results;
}

/**
 * Format search results for inclusion in a prompt
 */
export function formatContext(results: SearchResult[]): string {
  if (results.length === 0) {
    return '';
  }

  const context = results
    .map((result, i) => {
      const headingPath = result.headings.length > 0
        ? `\n${result.headings.join(' > ')}`
        : '';

      return `[${i + 1}] ${result.repo} - ${result.filePath}${headingPath}
${result.text}
`;
    })
    .join('\n---\n\n');

  return `## Relevant Documentation Context

${context}

Use the above context to answer questions about Polkadot. When referencing information, cite the source using [n] notation.`;
}

/**
 * Format citations for inclusion at the end of a response
 */
export function formatCitations(results: SearchResult[]): string {
  if (results.length === 0) {
    return '';
  }

  const citations = results
    .map((result, i) => {
      const title = result.headings.length > 0
        ? result.headings[result.headings.length - 1]
        : result.filePath.split('/').pop()?.replace(/\.mdx?$/, '') || 'Documentation';

      return `[${i + 1}] ${title} - ${result.url}`;
    })
    .join('\n');

  return `\n\n## Citations\n\n${citations}`;
}

/**
 * Check if a query is Polkadot-related (simple heuristic)
 */
export function isPolkadotQuery(query: string): boolean {
  const keywords = [
    'polkadot',
    'substrate',
    'parachain',
    'kusama',
    'westend',
    'rococo',
    'xcm',
    'pallet',
    'extrinsic',
    'runtime',
    'ink!',
    'ink',
    'smoldot',
    'cumulus',
    'aura',
    'babe',
    'grandpa',
    'nomination',
    'validator',
    'collator',
    'staking',
    'dot',
    'ksm',
  ];

  const lowerQuery = query.toLowerCase();
  return keywords.some(keyword => lowerQuery.includes(keyword));
}

/**
 * Retrieve and format context for a query
 */
export async function retrieveContext(
  query: string,
  config: RetrieveConfig = {}
): Promise<{ context: string; citations: string; results: SearchResult[] }> {
  const results = await searchDocs(query, config);
  const context = formatContext(results);
  const citations = formatCitations(results);

  return { context, citations, results };
}