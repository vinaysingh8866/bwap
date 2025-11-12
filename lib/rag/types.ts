// Enhanced type definitions for the Polkadot RAG system

export interface EmbeddedChunk {
  id: string; // SHA-1 hash of content for deduplication
  text: string; // The actual chunk text
  embedding: number[]; // Vector embedding
  metadata: {
    repo: string; // e.g., "polkadot-developers/polkadot-docs"
    filePath: string; // Relative path within repo
    headings: string[]; // Nearest headings for context
    url: string; // Public docs URL or GitHub blob URL
    chunkIndex: number; // Position in the file
    totalChunks: number; // Total chunks from this file
  };
}

export interface RepoShard {
  repo: string;
  chunks: EmbeddedChunk[];
  createdAt: string;
  model: string; // embedding model id
}

export interface ShardReference {
  key: string; // Blob storage key
  size: number; // File size in bytes
  etag?: string; // For caching
  chunkCount: number;
}

export interface RepoManifestEntry {
  repo: string;
  shards: ShardReference[];
  totalChunks: number;
  lastUpdated: string;
}

export interface EmbeddingManifest {
  version: string; // Schema version
  createdAt: string;
  model: string; // embedding model id (e.g., "openai/text-embedding-3-small")
  repos: RepoManifestEntry[];
  totalChunks: number;
  chunkConfig: {
    maxTokens: number;
    overlapRatio: number;
  };
}

export interface SearchResult {
  text: string;
  url: string;
  repo: string;
  score: number;
  filePath: string;
  headings: string[];
}

export interface ChunkConfig {
  maxTokens?: number; // Default: 1200
  overlapRatio?: number; // Default: 0.2
  minChunkSize?: number; // Default: 100 tokens
}

export interface IngestionStats {
  repo: string;
  filesProcessed: number;
  chunksCreated: number;
  tokensProcessed: number;
  errors: string[];
  duration: number;
}

// Legacy types for backward compatibility
export type EmbeddingIndex = {
  version: number;
  createdAt: string;
  model: string;
  chunks: EmbeddedChunk[];
};

