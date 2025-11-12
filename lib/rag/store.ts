// Vercel Blob storage integration for RAG indices
import { put, list, head, getDownloadUrl } from '@vercel/blob';
import {
  EmbeddedChunk,
  RepoShard,
  EmbeddingManifest,
  ShardReference,
  RepoManifestEntry,
} from './types';

const BLOB_PREFIX = 'polkadot-rag';
const MANIFEST_VERSION = '1.0.0';

// In-memory LRU cache for shards (without Redis)
class ShardCache {
  private cache: Map<string, RepoShard> = new Map();
  private accessOrder: string[] = [];
  private maxSize: number;

  constructor(maxSize: number = 10) {
    this.maxSize = maxSize;
  }

  get(key: string): RepoShard | undefined {
    const shard = this.cache.get(key);
    if (shard) {
      // Move to end (most recently used)
      this.accessOrder = this.accessOrder.filter(k => k !== key);
      this.accessOrder.push(key);
    }
    return shard;
  }

  set(key: string, shard: RepoShard): void {
    if (this.cache.has(key)) {
      // Update existing
      this.cache.set(key, shard);
      this.accessOrder = this.accessOrder.filter(k => k !== key);
      this.accessOrder.push(key);
    } else {
      // Add new
      if (this.accessOrder.length >= this.maxSize) {
        // Evict least recently used
        const lru = this.accessOrder.shift();
        if (lru) this.cache.delete(lru);
      }
      this.cache.set(key, shard);
      this.accessOrder.push(key);
    }
  }

  clear(): void {
    this.cache.clear();
    this.accessOrder = [];
  }
}

// Global shard cache instance
const shardCache = new ShardCache();

// Manifest cache with TTL
let manifestCache: { manifest: EmbeddingManifest; timestamp: number } | null = null;
const MANIFEST_CACHE_TTL = 15 * 60 * 1000; // 15 minutes

/**
 * Generate a unique key for a shard
 */
function generateShardKey(repo: string, shardIndex: number = 0): string {
  const repoSlug = repo.replace('/', '__');
  const timestamp = Date.now().toString(36);
  return `${BLOB_PREFIX}/shards/${repoSlug}--${shardIndex}--${timestamp}.json`;
}

/**
 * Generate the manifest key
 */
function generateManifestKey(model: string): string {
  const modelHash = model.replace(/[^a-zA-Z0-9]/g, '-');
  return `${BLOB_PREFIX}/manifest-v${MANIFEST_VERSION}-${modelHash}.json`;
}

/**
 * Upload a shard to Blob storage
 */
export async function uploadShard(
  repo: string,
  chunks: EmbeddedChunk[],
  model: string,
  shardIndex: number = 0
): Promise<ShardReference> {
  const shard: RepoShard = {
    repo,
    chunks,
    createdAt: new Date().toISOString(),
    model,
  };

  const key = generateShardKey(repo, shardIndex);
  const content = JSON.stringify(shard);
  const size = new TextEncoder().encode(content).length;

  const blob = await put(key, content, {
    access: 'public',
    contentType: 'application/json',
  });

  return {
    key,
    size,
    etag: blob.url.split('/').pop(), // Use URL suffix as etag
    chunkCount: chunks.length,
  };
}

/**
 * Upload shards for a repository
 */
export async function uploadRepoShards(
  repo: string,
  chunks: EmbeddedChunk[],
  model: string,
  maxShardSize: number = 10 * 1024 * 1024 // 10MB default
): Promise<ShardReference[]> {
  const shards: ShardReference[] = [];
  let currentShard: EmbeddedChunk[] = [];
  let currentSize = 0;
  let shardIndex = 0;

  for (const chunk of chunks) {
    const chunkSize = new TextEncoder().encode(JSON.stringify(chunk)).length;

    if (currentSize + chunkSize > maxShardSize && currentShard.length > 0) {
      // Upload current shard
      const ref = await uploadShard(repo, currentShard, model, shardIndex);
      shards.push(ref);

      // Start new shard
      currentShard = [chunk];
      currentSize = chunkSize;
      shardIndex++;
    } else {
      currentShard.push(chunk);
      currentSize += chunkSize;
    }
  }

  // Upload remaining chunks
  if (currentShard.length > 0) {
    const ref = await uploadShard(repo, currentShard, model, shardIndex);
    shards.push(ref);
  }

  return shards;
}

/**
 * Upload or update the manifest
 */
export async function uploadManifest(
  manifest: EmbeddingManifest
): Promise<string> {
  const key = generateManifestKey(manifest.model);
  const content = JSON.stringify(manifest, null, 2);

  const blob = await put(key, content, {
    access: 'public',
    contentType: 'application/json',
  });

  // Clear cache when updating
  manifestCache = null;

  return blob.url;
}

/**
 * Create a new manifest
 */
export function createManifest(
  model: string,
  repos: RepoManifestEntry[],
  chunkConfig: { maxTokens: number; overlapRatio: number }
): EmbeddingManifest {
  const totalChunks = repos.reduce((sum, repo) => sum + repo.totalChunks, 0);

  return {
    version: MANIFEST_VERSION,
    createdAt: new Date().toISOString(),
    model,
    repos,
    totalChunks,
    chunkConfig,
  };
}

/**
 * Download the manifest from Blob storage
 */
export async function downloadManifest(model: string): Promise<EmbeddingManifest | null> {
  // Check cache first
  if (manifestCache && Date.now() - manifestCache.timestamp < MANIFEST_CACHE_TTL) {
    return manifestCache.manifest;
  }

  try {
    const key = generateManifestKey(model);
    const url = getDownloadUrl(key);
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const text = await response.text();
    const manifest = JSON.parse(text) as EmbeddingManifest;

    // Update cache
    manifestCache = { manifest, timestamp: Date.now() };

    return manifest;
  } catch (error) {
    console.error('Failed to download manifest:', error);
    return null;
  }
}

/**
 * Download a shard from Blob storage
 */
export async function downloadShard(key: string): Promise<RepoShard | null> {
  // Check cache first
  const cached = shardCache.get(key);
  if (cached) {
    return cached;
  }

  try {
    const url = getDownloadUrl(key);
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const text = await response.text();
    const shard = JSON.parse(text) as RepoShard;

    // Update cache
    shardCache.set(key, shard);

    return shard;
  } catch (error) {
    console.error(`Failed to download shard ${key}:`, error);
    return null;
  }
}

/**
 * Download all shards for specified repositories
 */
export async function downloadShards(
  manifest: EmbeddingManifest,
  repos?: string[]
): Promise<EmbeddedChunk[]> {
  const chunks: EmbeddedChunk[] = [];
  const repoFilter = repos ? new Set(repos) : null;

  for (const repoEntry of manifest.repos) {
    if (repoFilter && !repoFilter.has(repoEntry.repo)) {
      continue;
    }

    for (const shardRef of repoEntry.shards) {
      const shard = await downloadShard(shardRef.key);
      if (shard) {
        chunks.push(...shard.chunks);
      }
    }
  }

  return chunks;
}

/**
 * Check if a manifest exists
 */
export async function manifestExists(model: string): Promise<boolean> {
  try {
    const key = generateManifestKey(model);
    const metadata = await head(key);
    return !!metadata;
  } catch {
    return false;
  }
}

/**
 * List all available manifests
 */
export async function listManifests(): Promise<string[]> {
  try {
    const { blobs } = await list({
      prefix: `${BLOB_PREFIX}/manifest-`,
    });

    return blobs
      .map(blob => blob.pathname)
      .filter(path => path.includes('manifest-'));
  } catch (error) {
    console.error('Failed to list manifests:', error);
    return [];
  }
}

/**
 * Clear all caches
 */
export function clearCaches(): void {
  shardCache.clear();
  manifestCache = null;
}