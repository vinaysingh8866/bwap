/**
 * Dedot Transaction Builder
 *
 * Server-side transaction building and estimation using dedot
 */

import { getDedotClient, formatBalance } from './dedot-client';
import type { PolkadotChain } from './types';

/**
 * Build a balance transfer transaction
 */
export async function buildTransfer(
  chain: PolkadotChain,
  recipient: string,
  amount: string // in planck (smallest unit)
): Promise<{
  extrinsic: any;
  estimatedFee: string;
  formattedFee: string;
}> {
  const client = await getDedotClient(chain);

  console.log(`[DedotTx] Building transfer on ${chain}:`, {
    recipient,
    amount,
  });

  // Build the transfer extrinsic
  const tx = client.tx.balances.transferKeepAlive(recipient, BigInt(amount));

  console.log(`[DedotTx] Transaction built:`, tx);

  // Get payment info to estimate fees
  // Note: We need a signer address for fee estimation
  // For now, return a placeholder - the actual fee will be calculated when signing
  const estimatedFee = '100000000'; // Placeholder: 0.01 token

  // Get chain properties for formatting
  const properties = await client.rpc.system_properties();
  const decimalsRaw = properties.tokenDecimals;
  const symbolRaw = properties.tokenSymbol;

  const decimals = Array.isArray(decimalsRaw) ? decimalsRaw[0] : decimalsRaw || 10;
  const symbol = Array.isArray(symbolRaw) ? symbolRaw[0] : symbolRaw || 'PAS';

  const formattedFee = formatBalance(estimatedFee, decimals, symbol);

  console.log(`[DedotTx] Estimated fee:`, formattedFee);

  return {
    extrinsic: tx,
    estimatedFee,
    formattedFee,
  };
}

/**
 * Estimate transaction fee
 */
export async function estimateFee(
  chain: PolkadotChain,
  extrinsic: any,
  signerAddress: string
): Promise<{
  partialFee: string;
  formatted: string;
}> {
  const client = await getDedotClient(chain);

  console.log(`[DedotTx] Estimating fee for signer:`, signerAddress);

  try {
    // Get payment info
    const paymentInfo = await extrinsic.paymentInfo(signerAddress);

    const partialFee = paymentInfo.partialFee.toString();

    // Get chain properties for formatting
    const properties = await client.rpc.system_properties();
    const decimalsRaw = properties.tokenDecimals;
    const symbolRaw = properties.tokenSymbol;

    const decimals = Array.isArray(decimalsRaw) ? decimalsRaw[0] : decimalsRaw || 10;
    const symbol = Array.isArray(symbolRaw) ? symbolRaw[0] : symbolRaw || 'PAS';

    const formatted = formatBalance(partialFee, decimals, symbol);

    console.log(`[DedotTx] Fee estimated:`, formatted);

    return {
      partialFee,
      formatted,
    };
  } catch (error) {
    console.error(`[DedotTx] Fee estimation failed:`, error);
    // Return fallback estimate
    const fallbackFee = '100000000'; // 0.01 token
    const properties = await client.rpc.system_properties();
    const decimalsRaw = properties.tokenDecimals;
    const symbolRaw = properties.tokenSymbol;

    const decimals = Array.isArray(decimalsRaw) ? decimalsRaw[0] : decimalsRaw || 10;
    const symbol = Array.isArray(symbolRaw) ? symbolRaw[0] : symbolRaw || 'PAS';

    return {
      partialFee: fallbackFee,
      formatted: formatBalance(fallbackFee, decimals, symbol),
    };
  }
}

/**
 * Convert human-readable amount to planck
 */
export function toPlanck(amount: string, decimals: number): string {
  const parts = amount.split('.');
  const wholePart = parts[0] || '0';
  const fractionalPart = (parts[1] || '').padEnd(decimals, '0').slice(0, decimals);

  const value = BigInt(wholePart) * BigInt(10 ** decimals) + BigInt(fractionalPart || '0');
  return value.toString();
}
