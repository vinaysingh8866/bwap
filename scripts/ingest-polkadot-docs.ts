#!/usr/bin/env tsx
// CLI script for ingesting Polkadot documentation into RAG system
import { promises as fs } from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { program } from 'commander';
import { glob } from 'glob';
import chalk from 'chalk';
import ora from 'ora';

// Import RAG modules
import { POLKADOT_DOC_SOURCES } from '../lib/rag/sources';
import { chunkMarkdown, deduplicateChunks } from '../lib/rag/chunker';
import { embedChunks, getModelId } from '../lib/rag/embed';
import {
  uploadRepoShards,
  uploadManifest,
  createManifest,
  manifestExists,
} from '../lib/rag/store';
import type {
  IngestionStats,
  RepoManifestEntry,
  ChunkConfig,
  EmbeddedChunk,
} from '../lib/rag/types';

// Configuration
const TEMP_DIR = path.join(process.cwd(), '.tmp-rag-ingest');
const DEFAULT_CHUNK_CONFIG: ChunkConfig = {
  maxTokens: 1200,
  overlapRatio: 0.2,
  minChunkSize: 100,
};

/**
 * Clone a repository
 */
async function cloneRepo(repo: string, cloneUrl: string): Promise<string> {
  const repoDir = path.join(TEMP_DIR, repo.replace('/', '__'));

  // Create temp directory
  await fs.mkdir(TEMP_DIR, { recursive: true });

  // Check if already cloned
  try {
    await fs.access(repoDir);
    console.log(chalk.yellow(`  Repository already cloned: ${repo}`));
  } catch {
    // Clone the repository (shallow clone for speed)
    console.log(chalk.cyan(`  Cloning ${repo}...`));
    execSync(`git clone --depth 1 ${cloneUrl} ${repoDir}`, {
      stdio: 'pipe',
    });
  }

  return repoDir;
}

/**
 * Find all Markdown files in a directory
 */
async function findMarkdownFiles(dir: string): Promise<string[]> {
  const patterns = [
    '**/*.md',
    '**/*.mdx',
  ];

  const ignorePatterns = [
    '**/node_modules/**',
    '**/.git/**',
    '**/dist/**',
    '**/build/**',
    '**/.next/**',
    '**/coverage/**',
    '**/CHANGELOG*.md',
    '**/LICENSE*.md',
  ];

  const files: string[] = [];

  for (const pattern of patterns) {
    const matches = await glob(pattern, {
      cwd: dir,
      ignore: ignorePatterns,
      absolute: false,
    });
    files.push(...matches);
  }

  return files;
}

/**
 * Process a single repository
 */
async function processRepo(
  repo: string,
  cloneUrl: string,
  docsSite: string | undefined,
  chunkConfig: ChunkConfig,
  dryRun: boolean
): Promise<{ stats: IngestionStats; chunks: EmbeddedChunk[] }> {
  const spinner = ora(`Processing ${repo}`).start();
  const stats: IngestionStats = {
    repo,
    filesProcessed: 0,
    chunksCreated: 0,
    tokensProcessed: 0,
    errors: [],
    duration: 0,
  };

  const startTime = Date.now();
  let allChunks: Omit<EmbeddedChunk, 'embedding'>[] = [];

  try {
    // Clone repository
    spinner.text = `Cloning ${repo}...`;
    const repoDir = await cloneRepo(repo, cloneUrl);

    // Find Markdown files
    spinner.text = `Finding Markdown files in ${repo}...`;
    const mdFiles = await findMarkdownFiles(repoDir);
    console.log(chalk.gray(`  Found ${mdFiles.length} Markdown files`));

    // Process each file
    for (const file of mdFiles) {
      try {
        const filePath = path.join(repoDir, file);
        const content = await fs.readFile(filePath, 'utf-8');

        // Skip empty files
        if (!content.trim()) continue;

        // Chunk the file
        const chunks = chunkMarkdown(content, file, repo, chunkConfig);

        // Update URLs if docs site is available
        if (docsSite && chunks.length > 0) {
          for (const chunk of chunks) {
            // Try to construct docs site URL
            const cleanPath = file
              .replace(/\.mdx?$/, '')
              .replace(/\/index$/, '');
            chunk.metadata.url = `${docsSite}/${cleanPath}`;
          }
        }

        allChunks.push(...chunks);
        stats.filesProcessed++;
        stats.tokensProcessed += content.length / 4; // Rough estimate
      } catch (error) {
        const errorMsg = `Failed to process ${file}: ${(error as Error).message}`;
        stats.errors.push(errorMsg);
        console.error(chalk.red(`  ${errorMsg}`));
      }
    }

    // Deduplicate chunks
    spinner.text = `Deduplicating chunks for ${repo}...`;
    const beforeCount = allChunks.length;
    allChunks = deduplicateChunks(allChunks);
    const dedupeCount = beforeCount - allChunks.length;
    if (dedupeCount > 0) {
      console.log(chalk.gray(`  Removed ${dedupeCount} duplicate chunks`));
    }

    // Embed chunks (unless dry run)
    let embeddedChunks: EmbeddedChunk[] = [];
    if (!dryRun && allChunks.length > 0) {
      spinner.text = `Embedding ${allChunks.length} chunks for ${repo}...`;
      embeddedChunks = await embedChunks(allChunks, {
        batchSize: 64,
        maxRetries: 3,
      });
    } else {
      // For dry run, create fake embeddings
      embeddedChunks = allChunks.map(chunk => ({
        ...chunk,
        embedding: new Array(1536).fill(0),
      }));
    }

    stats.chunksCreated = embeddedChunks.length;
    stats.duration = Date.now() - startTime;

    spinner.succeed(
      chalk.green(`✓ ${repo}: ${stats.chunksCreated} chunks from ${stats.filesProcessed} files`)
    );

    return { stats, chunks: embeddedChunks };
  } catch (error) {
    stats.errors.push((error as Error).message);
    stats.duration = Date.now() - startTime;
    spinner.fail(chalk.red(`✗ ${repo}: ${(error as Error).message}`));
    return { stats, chunks: [] };
  }
}

/**
 * Clean up temporary files
 */
async function cleanup(force: boolean = false): Promise<void> {
  if (!force) {
    console.log(chalk.yellow(`\nTemporary files kept at: ${TEMP_DIR}`));
    console.log(chalk.gray('Run with --clean to remove them'));
    return;
  }

  try {
    await fs.rm(TEMP_DIR, { recursive: true, force: true });
    console.log(chalk.green('✓ Cleaned up temporary files'));
  } catch (error) {
    console.error(chalk.red(`Failed to clean up: ${(error as Error).message}`));
  }
}

/**
 * Main ingestion function
 */
async function ingest(options: any): Promise<void> {
  console.log(chalk.bold('\n🚀 Polkadot Documentation Ingestion\n'));

  // Parse options
  const repos = options.only
    ? options.only.split(',').map((r: string) => r.trim())
    : POLKADOT_DOC_SOURCES.map(s => s.repo);

  const chunkConfig: ChunkConfig = {
    maxTokens: options.maxTokens || DEFAULT_CHUNK_CONFIG.maxTokens,
    overlapRatio: options.overlapRatio || DEFAULT_CHUNK_CONFIG.overlapRatio,
    minChunkSize: options.minChunkSize || DEFAULT_CHUNK_CONFIG.minChunkSize,
  };

  const model = getModelId(options.model);

  // Check if manifest already exists
  if (!options.force && !options.dryRun && await manifestExists(model)) {
    console.log(chalk.yellow('⚠ Manifest already exists for this model'));
    console.log(chalk.gray('Use --force to overwrite'));
    return;
  }

  console.log(chalk.cyan('Configuration:'));
  console.log(`  Model: ${model}`);
  console.log(`  Repos: ${repos.length}`);
  console.log(`  Chunk size: ${chunkConfig.maxTokens} tokens`);
  console.log(`  Overlap: ${(chunkConfig.overlapRatio! * 100).toFixed(0)}%`);
  console.log(`  Mode: ${options.dryRun ? 'DRY RUN' : options.upload ? 'UPLOAD' : 'LOCAL'}\n`);

  // Process repositories
  const allStats: IngestionStats[] = [];
  const manifestEntries: RepoManifestEntry[] = [];

  for (const repoName of repos) {
    const source = POLKADOT_DOC_SOURCES.find(s => s.repo === repoName);
    if (!source) {
      console.error(chalk.red(`✗ Unknown repository: ${repoName}`));
      continue;
    }

    const { stats, chunks } = await processRepo(
      source.repo,
      source.cloneUrl,
      source.docsSite,
      chunkConfig,
      options.dryRun
    );

    allStats.push(stats);

    // Upload shards (unless dry run or local mode)
    if (!options.dryRun && options.upload && chunks.length > 0) {
      const spinner = ora(`Uploading shards for ${source.repo}...`).start();
      try {
        const shardRefs = await uploadRepoShards(
          source.repo,
          chunks,
          model,
          options.shardSize * 1024 * 1024
        );

        manifestEntries.push({
          repo: source.repo,
          shards: shardRefs,
          totalChunks: chunks.length,
          lastUpdated: new Date().toISOString(),
        });

        spinner.succeed(chalk.green(`✓ Uploaded ${shardRefs.length} shards for ${source.repo}`));
      } catch (error) {
        spinner.fail(chalk.red(`✗ Upload failed: ${(error as Error).message}`));
      }
    } else if (!options.dryRun && !options.upload) {
      // Save to local file
      const outputDir = options.out || './tmp/rag-index';
      await fs.mkdir(outputDir, { recursive: true });
      const outputFile = path.join(outputDir, `${source.repo.replace('/', '__')}.json`);
      await fs.writeFile(outputFile, JSON.stringify(chunks, null, 2));
      console.log(chalk.gray(`  Saved to ${outputFile}`));
    }
  }

  // Upload manifest (if uploading and not dry run)
  if (!options.dryRun && options.upload && manifestEntries.length > 0) {
    const spinner = ora('Uploading manifest...').start();
    try {
      const manifest = createManifest(model, manifestEntries, {
        maxTokens: chunkConfig.maxTokens!,
        overlapRatio: chunkConfig.overlapRatio!,
      });

      const url = await uploadManifest(manifest);
      spinner.succeed(chalk.green(`✓ Manifest uploaded: ${url}`));
    } catch (error) {
      spinner.fail(chalk.red(`✗ Manifest upload failed: ${(error as Error).message}`));
    }
  }

  // Print summary
  console.log(chalk.bold('\n📊 Summary:\n'));
  const totalFiles = allStats.reduce((sum, s) => sum + s.filesProcessed, 0);
  const totalChunks = allStats.reduce((sum, s) => sum + s.chunksCreated, 0);
  const totalErrors = allStats.reduce((sum, s) => sum + s.errors.length, 0);

  console.log(`  Files processed: ${totalFiles}`);
  console.log(`  Chunks created: ${totalChunks}`);
  console.log(`  Errors: ${totalErrors}`);

  if (totalErrors > 0) {
    console.log(chalk.yellow('\n⚠ Errors encountered:'));
    allStats.forEach(stats => {
      stats.errors.forEach(error => {
        console.log(chalk.red(`  - ${stats.repo}: ${error}`));
      });
    });
  }

  // Cleanup
  if (options.clean) {
    await cleanup(true);
  } else {
    await cleanup(false);
  }
}

// CLI setup
program
  .name('ingest-polkadot-docs')
  .description('Ingest Polkadot documentation for RAG')
  .option('--only <repos>', 'Process only specific repos (comma-separated)')
  .option('--upload', 'Upload to Vercel Blob storage')
  .option('--dry-run', 'Run without embedding or uploading')
  .option('--force', 'Overwrite existing manifest')
  .option('--out <dir>', 'Output directory for local files (default: ./tmp/rag-index)')
  .option('--clean', 'Clean up temporary files after ingestion')
  .option('--model <model>', 'Embedding model to use')
  .option('--shard-size <MB>', 'Maximum shard size in MB', '10')
  .option('--max-tokens <n>', 'Maximum tokens per chunk', '1200')
  .option('--overlap-ratio <n>', 'Overlap ratio between chunks', '0.2')
  .option('--min-chunk-size <n>', 'Minimum chunk size in tokens', '100')
  .action(ingest);

// Handle errors
process.on('unhandledRejection', (error) => {
  console.error(chalk.red('\n✗ Fatal error:'), error);
  process.exit(1);
});

// Run CLI
program.parse();