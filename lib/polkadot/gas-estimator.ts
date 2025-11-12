/**
 * Polkadot Fee Estimator
 *
 * Estimates transaction fees (gas) for Polkadot extrinsics
 */

import type { SubmittableExtrinsic } from "@polkadot/api/types";
import type { ISubmittableResult } from "@polkadot/types/types";
import type { PolkadotClient, FeeEstimate, AccountBalance } from "./types";
import { fromPlanck } from "./transaction-builder";

/**
 * Estimate transaction fee
 */
export async function estimateTransactionFee(
  client: PolkadotClient,
  extrinsic: SubmittableExtrinsic<"promise", ISubmittableResult>,
  senderAddress: string,
  options?: {
    multiplier?: number; // Safety multiplier (e.g., 1.2 = 20% extra)
  }
): Promise<FeeEstimate> {
  try {
    // Get payment info
    const paymentInfo = await extrinsic.paymentInfo(senderAddress);
    const info = paymentInfo as any;

    // Extract fee components
    const partialFee = BigInt(info.partialFee.toString());
    const weight = BigInt((info.weight?.refTime || info.weight || 0).toString());

    // Apply multiplier if provided
    const multiplier = options?.multiplier || 1.0;
    const adjustedFee = BigInt(Math.ceil(Number(partialFee) * multiplier));

    // Get chain info for formatting
    const chainInfo = await client.api.registry.getChainProperties();
    const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
    const symbolArr = chainInfo?.tokenSymbol.toJSON() as string[] | undefined;
    const decimals = decimalsArr?.[0] || 10;
    const symbol = symbolArr?.[0] || "DOT";

    // Format fee
    const formatted = `${fromPlanck(adjustedFee, decimals)} ${symbol}`;

    return {
      partialFee: adjustedFee,
      weight,
      formatted,
      symbol,
    };
  } catch (error: any) {
    console.error("[GasEstimator] Failed to estimate fee:", error);
    throw new Error(`Fee estimation failed: ${error?.message || String(error)}`);
  }
}

/**
 * Check if account has sufficient balance for transaction
 */
export async function hasSufficientBalance(
  client: PolkadotClient,
  address: string,
  amount: bigint,
  estimatedFee: bigint
): Promise<{
  sufficient: boolean;
  balance: bigint;
  required: bigint;
  shortfall?: bigint;
}> {
  // Get account balance
  const accountInfo = await client.api.query.system.account(address);
  const account = accountInfo as any;
  const freeBalance = BigInt(account.data.free.toString());

  const required = amount + estimatedFee;
  const sufficient = freeBalance >= required;

  return {
    sufficient,
    balance: freeBalance,
    required,
    shortfall: sufficient ? undefined : required - freeBalance,
  };
}

/**
 * Estimate fee for transfer
 */
export async function estimateTransferFee(
  client: PolkadotClient,
  senderAddress: string,
  recipientAddress: string,
  amount: bigint,
  options?: {
    multiplier?: number;
  }
): Promise<FeeEstimate> {
  // Build temporary extrinsic for estimation
  const extrinsic = client.api.tx.balances.transferKeepAlive(
    recipientAddress,
    amount.toString()
  );

  return estimateTransactionFee(client, extrinsic, senderAddress, options);
}

/**
 * Estimate fee for staking bond
 */
export async function estimateBondFee(
  client: PolkadotClient,
  senderAddress: string,
  amount: bigint,
  options?: {
    multiplier?: number;
  }
): Promise<FeeEstimate> {
  const extrinsic = client.api.tx.staking.bond(amount.toString(), "Staked");

  return estimateTransactionFee(client, extrinsic, senderAddress, options);
}

/**
 * Estimate fee for nomination
 */
export async function estimateNominateFee(
  client: PolkadotClient,
  senderAddress: string,
  targets: string[],
  options?: {
    multiplier?: number;
  }
): Promise<FeeEstimate> {
  const extrinsic = client.api.tx.staking.nominate(targets);

  return estimateTransactionFee(client, extrinsic, senderAddress, options);
}

/**
 * Get existential deposit (minimum balance to keep account alive)
 */
export async function getExistentialDeposit(
  client: PolkadotClient
): Promise<bigint> {
  const existentialDeposit = client.api.consts.balances.existentialDeposit;
  return BigInt(existentialDeposit.toString());
}

/**
 * Calculate maximum transferable amount
 */
export async function getMaxTransferableAmount(
  client: PolkadotClient,
  address: string,
  recipientAddress: string
): Promise<{
  max: bigint;
  existentialDeposit: bigint;
  estimatedFee: bigint;
  freeBalance: bigint;
}> {
  // Get account balance
  const accountInfo = await client.api.query.system.account(address);
  const account = accountInfo as any;
  const freeBalance = BigInt(account.data.free.toString());

  // Get existential deposit
  const existentialDeposit = await getExistentialDeposit(client);

  // Estimate fee for max transfer (use free balance as rough estimate)
  const tempFee = await estimateTransferFee(
    client,
    address,
    recipientAddress,
    freeBalance
  );

  // Calculate max transferable (free balance - fee - existential deposit)
  const max = freeBalance - tempFee.partialFee - existentialDeposit;

  return {
    max: max > 0n ? max : 0n,
    existentialDeposit,
    estimatedFee: tempFee.partialFee,
    freeBalance,
  };
}

/**
 * Format fee estimate for display
 */
export function formatFeeEstimate(
  fee: FeeEstimate,
  options?: {
    includeSymbol?: boolean;
    precision?: number;
  }
): string {
  const includeSymbol = options?.includeSymbol ?? true;

  if (includeSymbol) {
    return fee.formatted;
  }

  // Extract just the number from formatted string
  return fee.formatted.replace(` ${fee.symbol}`, "");
}

/**
 * Compare fees
 */
export function compareFees(fee1: FeeEstimate, fee2: FeeEstimate): number {
  if (fee1.partialFee < fee2.partialFee) return -1;
  if (fee1.partialFee > fee2.partialFee) return 1;
  return 0;
}

/**
 * Calculate total cost (amount + fee)
 */
export function calculateTotalCost(amount: bigint, fee: bigint): bigint {
  return amount + fee;
}

/**
 * Estimate batch transaction fee
 */
export async function estimateBatchFee(
  client: PolkadotClient,
  extrinsics: SubmittableExtrinsic<"promise", ISubmittableResult>[],
  senderAddress: string,
  options?: {
    multiplier?: number;
    atomic?: boolean; // Use batchAll instead of batch
  }
): Promise<FeeEstimate> {
  const batchExtrinsic = options?.atomic
    ? client.api.tx.utility.batchAll(extrinsics)
    : client.api.tx.utility.batch(extrinsics);

  return estimateTransactionFee(client, batchExtrinsic, senderAddress, options);
}
