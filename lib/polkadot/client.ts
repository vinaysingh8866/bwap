/**
 * Polkadot API Client
 *
 * Manages connections to Polkadot RPC nodes with automatic reconnection
 * and connection pooling.
 */

import { ApiPromise, WsProvider } from "@polkadot/api";
import type { PolkadotChain, PolkadotClient, ChainConfig } from "./types";

/**
 * Chain configurations
 */
const CHAIN_CONFIGS: Record<PolkadotChain, ChainConfig> = {
  "paseo-asset-hub": {
    name: "Paseo Asset Hub",
    chainId: "paseo-asset-hub",
    rpcEndpoints: [
      "wss://sys.ibp.network/asset-hub-paseo",
    ],
    explorer: "https://assethub-paseo.subscan.io",
    nativeToken: {
      symbol: "PAS",
      decimals: 10,
    },
  },
  "paseo": {
    name: "Paseo Relay Chain",
    chainId: "paseo",
    rpcEndpoints: [
      "wss://paseo-rpc.polkadot.io",
      "wss://rpc.ibp.network/paseo",
      "wss://paseo.rpc.amforc.com",
    ],
    explorer: "https://paseo.subscan.io",
    nativeToken: {
      symbol: "PAS",
      decimals: 10,
    },
  },
};

/**
 * Client cache to avoid multiple connections to same chain
 */
const clientCache = new Map<PolkadotChain, PolkadotClient>();

/**
 * Create a new Polkadot API client
 */
export async function createPolkadotClient(
  chain: PolkadotChain,
  options?: {
    rpcEndpoint?: string;
    timeout?: number;
  }
): Promise<PolkadotClient> {
  const config = CHAIN_CONFIGS[chain];

  if (!config) {
    throw new Error(`Unsupported chain: ${chain}`);
  }

  // Use provided endpoint or first from config
  const endpoint = options?.rpcEndpoint || config.rpcEndpoints[0];
  const timeout = options?.timeout || 30000;

  console.log(`[PolkadotClient] Connecting to ${config.name} at ${endpoint}...`);

  try {
    // Create WebSocket provider with auto-reconnect
    const provider = new WsProvider(endpoint, 1000, {}, timeout);

    // Create API instance
    const api = await ApiPromise.create({
      provider,
      throwOnConnect: true,
    });

    // Wait for API to be ready
    await api.isReady;

    console.log(`[PolkadotClient] Connected to ${config.name}`);

    const client: PolkadotClient = {
      api,
      chain,
      isConnected: true,
      disconnect: async () => {
        console.log(`[PolkadotClient] Disconnecting from ${config.name}...`);
        await api.disconnect();
        clientCache.delete(chain);
      },
    };

    return client;
  } catch (error: any) {
    console.error(`[PolkadotClient] Failed to connect to ${config.name}:`, error);
    throw new Error(`Failed to connect to ${config.name}: ${error?.message || String(error)}`);
  }
}

/**
 * Get or create cached client
 */
export async function getPolkadotClient(
  chain: PolkadotChain,
  options?: {
    forceNew?: boolean;
    rpcEndpoint?: string;
  }
): Promise<PolkadotClient> {
  // Return cached client if available and not forcing new
  if (!options?.forceNew && clientCache.has(chain)) {
    const cached = clientCache.get(chain)!;

    // Check if still connected
    if (cached.isConnected && cached.api.isConnected) {
      return cached;
    } else {
      // Clean up stale connection
      try {
        await cached.disconnect();
      } catch (error) {
        console.warn("[PolkadotClient] Error disconnecting stale client:", error);
      }
      clientCache.delete(chain);
    }
  }

  // Create new client
  const client = await createPolkadotClient(chain, options);
  clientCache.set(chain, client);

  return client;
}

/**
 * Disconnect all cached clients
 */
export async function disconnectAll(): Promise<void> {
  console.log("[PolkadotClient] Disconnecting all clients...");

  const promises = Array.from(clientCache.values()).map((client) =>
    client.disconnect().catch((error) => {
      console.warn("[PolkadotClient] Error disconnecting client:", error);
    })
  );

  await Promise.all(promises);
  clientCache.clear();

  console.log("[PolkadotClient] All clients disconnected");
}

/**
 * Get chain configuration
 */
export function getChainConfig(chain: PolkadotChain): ChainConfig {
  const config = CHAIN_CONFIGS[chain];

  if (!config) {
    throw new Error(`Unsupported chain: ${chain}`);
  }

  return config;
}

/**
 * Get all supported chains
 */
export function getSupportedChains(): PolkadotChain[] {
  return Object.keys(CHAIN_CONFIGS) as PolkadotChain[];
}

/**
 * Test connection to a chain
 */
export async function testConnection(
  chain: PolkadotChain,
  rpcEndpoint?: string
): Promise<boolean> {
  try {
    const client = await createPolkadotClient(chain, { rpcEndpoint });
    const chainName = await client.api.rpc.system.chain();
    console.log(`[PolkadotClient] Connected to chain: ${chainName.toString()}`);
    await client.disconnect();
    return true;
  } catch (error) {
    console.error(`[PolkadotClient] Connection test failed:`, error);
    return false;
  }
}

/**
 * Get current block number
 */
export async function getCurrentBlockNumber(
  client: PolkadotClient
): Promise<number> {
  const header = await client.api.rpc.chain.getHeader();
  return header.number.toNumber();
}

/**
 * Wait for blocks
 */
export async function waitForBlocks(
  client: PolkadotClient,
  blocks: number
): Promise<void> {
  const startBlock = await getCurrentBlockNumber(client);
  const targetBlock = startBlock + blocks;

  return new Promise((resolve) => {
    const unsubscribe = client.api.rpc.chain.subscribeNewHeads((header) => {
      const currentBlock = header.number.toNumber();

      if (currentBlock >= targetBlock) {
        unsubscribe.then((unsub) => {
          if (typeof unsub === "function") unsub();
          resolve();
        });
      }
    });
  });
}
