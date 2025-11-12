// Embedding wrapper for Vercel AI SDK
import { gateway } from '@ai-sdk/gateway';
import { embedMany, embed } from 'ai';
import { EmbeddedChunk } from './types';

// Default model - good balance of quality and cost
const DEFAULT_MODEL = 'openai/text-embedding-3-small';

/**
 * Configuration for embedding operations
 */
export interface EmbedConfig {
  model?: string;
  batchSize?: number;
  maxRetries?: number;
  retryDelay?: number;
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Embed a single text string
 */
export async function embedText(
  text: string,
  config: EmbedConfig = {}
): Promise<number[]> {
  const { model = DEFAULT_MODEL, maxRetries = 3, retryDelay = 1000 } = config;

  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const { embedding } = await embed({
        model: gateway.textEmbeddingModel(model),
        value: text,
      });

      return embedding;
    } catch (error) {
      lastError = error as Error;
      console.error(`Embedding attempt ${attempt + 1} failed:`, error);

      if (attempt < maxRetries - 1) {
        // Exponential backoff
        await sleep(retryDelay * Math.pow(2, attempt));
      }
    }
  }

  throw new Error(`Failed to embed text after ${maxRetries} attempts: ${lastError?.message}`);
}

/**
 * Embed multiple texts in batches
 */
export async function embedTexts(
  texts: string[],
  config: EmbedConfig = {}
): Promise<number[][]> {
  const {
    model = DEFAULT_MODEL,
    batchSize = 100, // OpenAI supports up to 2048, but we'll be conservative
    maxRetries = 3,
    retryDelay = 1000,
  } = config;

  const embeddings: number[][] = [];

  // Process in batches
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const { embeddings: batchEmbeddings } = await embedMany({
          model: gateway.textEmbeddingModel(model),
          values: batch,
        });

        embeddings.push(...batchEmbeddings);

        // Log progress
        console.log(`Embedded batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(texts.length / batchSize)}`);

        break;
      } catch (error) {
        lastError = error as Error;
        console.error(`Batch embedding attempt ${attempt + 1} failed:`, error);

        if (attempt < maxRetries - 1) {
          // Exponential backoff
          await sleep(retryDelay * Math.pow(2, attempt));
        } else {
          // If all retries fail, try to recover with individual embeddings
          console.warn(`Batch failed, falling back to individual embeddings for ${batch.length} items`);

          for (const text of batch) {
            try {
              const embedding = await embedText(text, { model, maxRetries: 1 });
              embeddings.push(embedding);
            } catch (individualError) {
              console.error('Failed to embed individual text:', individualError);
              // Push zeros as fallback
              embeddings.push(new Array(1536).fill(0)); // Default dimension for text-embedding-3-small
            }
          }
        }
      }
    }

    // Rate limiting pause between batches
    if (i + batchSize < texts.length) {
      await sleep(100);
    }
  }

  return embeddings;
}

/**
 * Embed chunks for ingestion
 */
export async function embedChunks(
  chunks: Omit<EmbeddedChunk, 'embedding'>[],
  config: EmbedConfig = {}
): Promise<EmbeddedChunk[]> {
  const texts = chunks.map(chunk => chunk.text);
  const embeddings = await embedTexts(texts, config);

  return chunks.map((chunk, i) => ({
    ...chunk,
    embedding: embeddings[i],
  }));
}

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (normA * normB);
}

/**
 * Get the model identifier for manifest
 */
export function getModelId(model: string = DEFAULT_MODEL): string {
  // If model already includes provider prefix, return as is
  if (model.includes('/')) {
    return model;
  }
  // Otherwise add openai prefix
  return `openai/${model}`;
}