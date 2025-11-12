// Tool for searching Polkadot documentation using RAG
import { z } from 'zod';
import { tool } from 'ai';
import { searchDocs, formatCitations } from '../../../rag/retriever';
import type { SearchResult } from '../../../rag/types';

// Tool schema
export const searchPolkadotDocs = tool({
  description: 'Search Polkadot ecosystem documentation for relevant information',
  inputSchema: z.object({
    query: z
      .string()
      .min(1)
      .describe('The search query to find relevant documentation'),
    k: z
      .number()
      .min(1)
      .max(10)
      .default(5)
      .optional()
      .describe('Number of results to return (default: 5)'),
    repos: z
      .array(z.string())
      .optional()
      .describe('Optional list of repositories to search within'),
  }),

  execute: async ({ query, k = 5, repos }) => {
    try {
      // Check if RAG is enabled
      const ragEnabled = process.env.RAG_ENABLED === 'true';
      if (!ragEnabled) {
        return {
          success: false,
          error: 'RAG search is currently disabled. Set RAG_ENABLED=true to enable.',
          results: [],
        };
      }

      // Search for relevant documents
      const results = await searchDocs(query, {
        k,
        repos,
        scoreThreshold: 0.5,
        maxTokens: 2000,
      });

      if (results.length === 0) {
        return {
          success: true,
          message: 'No relevant documentation found for the query.',
          results: [],
        };
      }

      // Format results for the response
      const formattedResults = results.map((result, index) => ({
        index: index + 1,
        repo: result.repo,
        filePath: result.filePath,
        headings: result.headings,
        text: result.text.substring(0, 500) + (result.text.length > 500 ? '...' : ''),
        url: result.url,
        score: result.score.toFixed(3),
      }));

      // Generate citations
      const citations = formatCitations(results);

      return {
        success: true,
        message: `Found ${results.length} relevant documents`,
        results: formattedResults,
        fullContext: results.map(r => r.text).join('\n\n---\n\n'),
        citations,
      };
    } catch (error) {
      console.error('Error searching Polkadot docs:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to search documentation',
        results: [],
      };
    }
  },
});

// Export for use in the main tools registry
export default searchPolkadotDocs;