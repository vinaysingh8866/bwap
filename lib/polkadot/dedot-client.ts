/**
 * Dedot Client for Server-Side Polkadot Queries
 *
 * Uses dedot library (same as typink uses internally) for blockchain queries
 */

import { DedotClient, WsProvider } from 'dedot';
import { PolkadotChain } from './types';

const RPC_ENDPOINTS: Record<string, string[]> = {
  'paseo': [
    'wss://paseo.rpc.amforc.com',
    'wss://paseo-rpc.dwellir.com',
    'wss://rpc.ibp.network/paseo',
  ],
  'paseo-asset-hub': [
    'wss://asset-hub-paseo-rpc.dwellir.com',
    'wss://sys.ibp.network/asset-hub-paseo',
    'wss://asset-hub-paseo.dotters.network',
  ],
};

// Client cache
const clients = new Map<string, DedotClient>();

/**
 * Get or create a Dedot client for the specified chain
 */
export async function getDedotClient(chain: PolkadotChain): Promise<DedotClient> {
  const endpoints = RPC_ENDPOINTS[chain];

  if (!endpoints || endpoints.length === 0) {
    throw new Error(`Unsupported chain: ${chain}`);
  }

  // Return cached client if exists
  if (clients.has(chain)) {
    const client = clients.get(chain)!;
    return client;
  }

  // Try connecting to endpoints in order
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      console.log(`[Dedot] Connecting to ${chain} at ${endpoint}...`);
      const provider = new WsProvider(endpoint);
      const client = await DedotClient.new(provider);

      clients.set(chain, client);
      console.log(`[Dedot] Connected to ${chain} via ${endpoint}`);

      return client;
    } catch (error) {
      console.error(`[Dedot] Failed to connect to ${endpoint}:`, error);
      lastError = error as Error;
      continue;
    }
  }

  throw new Error(
    `Failed to connect to ${chain} after trying ${endpoints.length} endpoints. Last error: ${lastError?.message}`
  );
}

/**
 * Query account balance from System.Account pallet
 */
export async function queryBalance(
  chain: PolkadotChain,
  address: string
): Promise<{
  free: string;
  reserved: string;
  frozen: string;
  total: string;
  transferable: string;
  decimals: number;
  symbol: string;
}> {
  const client = await getDedotClient(chain);

  // Verify we're on the right chain
  const chainName = await client.rpc.system_chain();
  const genesisHash = client.genesisHash;

  console.log(`[Dedot] Connected chain:`, chainName);
  console.log(`[Dedot] Genesis hash:`, genesisHash);
  console.log(`[Dedot] Querying balance for ${address} on ${chain}`);

  // Query system account
  const accountInfo = await client.query.system.account(address);

  console.log(`[Dedot] Raw account info:`, accountInfo);
  console.log(`[Dedot] Account data:`, accountInfo.data);

  // Extract balance data
  const free = BigInt(accountInfo.data.free.toString());
  const reserved = BigInt(accountInfo.data.reserved.toString());
  const frozen = BigInt(accountInfo.data.frozen?.toString() || '0');

  console.log(`[Dedot] Extracted balances:`, {
    free: free.toString(),
    reserved: reserved.toString(),
    frozen: frozen.toString(),
  });

  const total = free + reserved;
  const transferable = free > frozen ? free - frozen : 0n;

  // Get chain properties for decimals and symbol
  const properties = await client.rpc.system_properties();
  const decimalsRaw = properties.tokenDecimals;
  const symbolRaw = properties.tokenSymbol;

  const decimals = Array.isArray(decimalsRaw) ? decimalsRaw[0] : decimalsRaw || 10;
  const symbol = Array.isArray(symbolRaw) ? symbolRaw[0] : symbolRaw || 'PAS';

  console.log(`[Dedot] Balance:`, {
    free: free.toString(),
    reserved: reserved.toString(),
    frozen: frozen.toString(),
    decimals,
    symbol,
  });

  return {
    free: free.toString(),
    reserved: reserved.toString(),
    frozen: frozen.toString(),
    total: total.toString(),
    transferable: transferable.toString(),
    decimals,
    symbol,
  };
}

/**
 * Format balance from planck to human-readable
 */
export function formatBalance(
  amount: bigint | string,
  decimals: number,
  symbol: string
): string {
  const value = typeof amount === 'string' ? BigInt(amount) : amount;
  const divisor = BigInt(10 ** decimals);
  const wholePart = value / divisor;
  const fractionalPart = value % divisor;

  // Format fractional part with leading zeros
  const fractionalStr = fractionalPart.toString().padStart(decimals, '0');

  // Trim trailing zeros
  const trimmed = fractionalStr.replace(/0+$/, '');

  if (trimmed === '') {
    return `${wholePart} ${symbol}`;
  }

  return `${wholePart}.${trimmed} ${symbol}`;
}

/**
 * Disconnect all clients
 */
export async function disconnectAll() {
  for (const [chain, client] of clients.entries()) {
    console.log(`[Dedot] Disconnecting from ${chain}`);
    await client.disconnect();
  }
  clients.clear();
}
