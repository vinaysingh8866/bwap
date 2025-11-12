#!/usr/bin/env tsx
// Script to check RAG ingestion status and what's uploaded

import chalk from 'chalk';
import { downloadManifest, listManifests } from '../lib/rag/store';
import { getModelId } from '../lib/rag/embed';

async function checkStatus() {
  console.log(chalk.bold('\n📊 RAG System Status\n'));

  try {
    // Check for manifests
    console.log(chalk.cyan('Checking for uploaded manifests...'));
    const manifests = await listManifests();

    if (manifests.length === 0) {
      console.log(chalk.yellow('⚠ No manifests found in Blob storage'));
      console.log(chalk.gray('Run ingestion to create the first index'));
      return;
    }

    console.log(chalk.green(`✓ Found ${manifests.length} manifest(s):\n`));
    for (const manifestPath of manifests) {
      console.log(`  - ${manifestPath}`);
    }

    // Check current manifest
    const modelId = getModelId();
    console.log(chalk.cyan(`\nChecking manifest for model: ${modelId}`));

    const manifest = await downloadManifest(modelId);

    if (!manifest) {
      console.log(chalk.yellow('⚠ No manifest found for current model'));
      console.log(chalk.gray('The model may not have been ingested yet'));
      return;
    }

    console.log(chalk.green('\n✓ Current manifest details:'));
    console.log(`  Version: ${manifest.version}`);
    console.log(`  Created: ${manifest.createdAt}`);
    console.log(`  Model: ${manifest.model}`);
    console.log(`  Total chunks: ${manifest.totalChunks}`);
    console.log(`  Chunk config: ${manifest.chunkConfig.maxTokens} tokens, ${(manifest.chunkConfig.overlapRatio * 100).toFixed(0)}% overlap`);

    console.log(chalk.cyan('\n📚 Indexed repositories:'));
    for (const repo of manifest.repos) {
      console.log(`  - ${chalk.bold(repo.repo)}`);
      console.log(`    Chunks: ${repo.totalChunks}`);
      console.log(`    Shards: ${repo.shards.length}`);
      console.log(`    Updated: ${repo.lastUpdated}`);
    }
  } catch (error) {
    console.error(chalk.red('✗ Error checking status:'), error);
  }
}

// Run the check
checkStatus().catch(console.error);