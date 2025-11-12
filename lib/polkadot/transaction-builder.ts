/**
 * Polkadot Transaction Builder
 *
 * Constructs and manages Polkadot extrinsics (transactions)
 */

import type { SubmittableExtrinsic } from "@polkadot/api/types";
import type { ISubmittableResult } from "@polkadot/types/types";
import { BN } from "@polkadot/util";
import type {
  PolkadotClient,
  TransferParams,
  TransactionOptions,
  NominationTargets,
  ReferendumVote,
} from "./types";

/**
 * Convert human-readable amount to Planck (smallest unit)
 */
export function toPlanck(amount: string, decimals: number): bigint {
  const [whole, fraction = ""] = amount.split(".");

  // Pad fraction to match decimals
  const paddedFraction = fraction.padEnd(decimals, "0").slice(0, decimals);

  // Combine whole and fraction
  const planckString = `${whole}${paddedFraction}`;

  return BigInt(planckString);
}

/**
 * Convert Planck to human-readable amount
 */
export function fromPlanck(planck: bigint, decimals: number): string {
  const planckString = planck.toString().padStart(decimals + 1, "0");
  const whole = planckString.slice(0, -decimals) || "0";
  const fraction = planckString.slice(-decimals);

  // Remove trailing zeros
  const trimmedFraction = fraction.replace(/0+$/, "");

  if (trimmedFraction) {
    return `${whole}.${trimmedFraction}`;
  }

  return whole;
}

/**
 * Build a transfer extrinsic
 */
export async function buildTransferExtrinsic(
  client: PolkadotClient,
  params: TransferParams,
  options?: TransactionOptions
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const { recipient, amount } = params;

  // Get chain decimals
  const chainInfo = await client.api.registry.getChainProperties();
  const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
  const decimals = decimalsArr?.[0] || 10;

  // Convert amount to Planck
  const amountInPlanck = toPlanck(amount, decimals);

  // Build transfer extrinsic
  const extrinsic = client.api.tx.balances.transferKeepAlive(
    recipient,
    amountInPlanck.toString()
  );

  return extrinsic;
}

/**
 * Build a transfer all extrinsic (send max balance minus fees)
 */
export async function buildTransferAllExtrinsic(
  client: PolkadotClient,
  recipient: string,
  keepAlive = true
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const extrinsic = client.api.tx.balances.transferAll(recipient, keepAlive);
  return extrinsic;
}

/**
 * Build a staking bond extrinsic
 */
export async function buildBondExtrinsic(
  client: PolkadotClient,
  amount: string,
  payee: "Staked" | "Stash" | "Controller" | { Account: string } = "Staked"
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  // Get chain decimals
  const chainInfo = await client.api.registry.getChainProperties();
  const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
  const decimals = decimalsArr?.[0] || 10;

  // Convert amount to Planck
  const amountInPlanck = toPlanck(amount, decimals);

  const extrinsic = client.api.tx.staking.bond(amountInPlanck.toString(), payee);

  return extrinsic;
}

/**
 * Build a nomination extrinsic
 */
export async function buildNominateExtrinsic(
  client: PolkadotClient,
  targets: string[]
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  if (targets.length === 0) {
    throw new Error("At least one nomination target is required");
  }

  if (targets.length > 16) {
    throw new Error("Maximum 16 nomination targets allowed");
  }

  const extrinsic = client.api.tx.staking.nominate(targets);

  return extrinsic;
}

/**
 * Build an unbond extrinsic
 */
export async function buildUnbondExtrinsic(
  client: PolkadotClient,
  amount: string
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  // Get chain decimals
  const chainInfo = await client.api.registry.getChainProperties();
  const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
  const decimals = decimalsArr?.[0] || 10;

  // Convert amount to Planck
  const amountInPlanck = toPlanck(amount, decimals);

  const extrinsic = client.api.tx.staking.unbond(amountInPlanck.toString());

  return extrinsic;
}

/**
 * Build a withdraw unbonded extrinsic
 */
export async function buildWithdrawUnbondedExtrinsic(
  client: PolkadotClient,
  numSlashingSpans: number
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const extrinsic = client.api.tx.staking.withdrawUnbonded(numSlashingSpans);

  return extrinsic;
}

/**
 * Build a payout stakers extrinsic (claim rewards)
 */
export async function buildPayoutStakersExtrinsic(
  client: PolkadotClient,
  validatorStash: string,
  era: number
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const extrinsic = client.api.tx.staking.payoutStakers(validatorStash, era);

  return extrinsic;
}

/**
 * Build a democracy vote extrinsic
 */
export async function buildVoteExtrinsic(
  client: PolkadotClient,
  params: ReferendumVote
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const { referendumIndex, vote, conviction = "None", amount } = params;

  // Get chain decimals
  const chainInfo = await client.api.registry.getChainProperties();
  const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
  const decimals = decimalsArr?.[0] || 10;

  // Create vote object
  let voteObject: any;

  if (amount) {
    // Standard vote with conviction
    const amountInPlanck = toPlanck(amount.toString(), decimals);
    voteObject = {
      Standard: {
        vote: { [vote === "aye" ? "Aye" : "Nay"]: true },
        balance: amountInPlanck.toString(),
        conviction,
      },
    };
  } else {
    // Simple vote
    voteObject = vote === "aye" ? "Aye" : "Nay";
  }

  const extrinsic = client.api.tx.democracy.vote(referendumIndex, voteObject);

  return extrinsic;
}

/**
 * Build a batch extrinsic (multiple transactions in one)
 */
export async function buildBatchExtrinsic(
  client: PolkadotClient,
  extrinsics: SubmittableExtrinsic<"promise", ISubmittableResult>[]
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  if (extrinsics.length === 0) {
    throw new Error("At least one extrinsic is required for batch");
  }

  const batch = client.api.tx.utility.batch(extrinsics);

  return batch;
}

/**
 * Build a batch all extrinsic (atomic batch - all or nothing)
 */
export async function buildBatchAllExtrinsic(
  client: PolkadotClient,
  extrinsics: SubmittableExtrinsic<"promise", ISubmittableResult>[]
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  if (extrinsics.length === 0) {
    throw new Error("At least one extrinsic is required for batch");
  }

  const batch = client.api.tx.utility.batchAll(extrinsics);

  return batch;
}

/**
 * Validate Polkadot address
 */
export function isValidPolkadotAddress(address: string): boolean {
  // Basic SS58 format validation
  return /^[1-9A-HJ-NP-Za-km-z]{47,48}$/.test(address);
}

/**
 * Sign extrinsic (for server-side signing with keyring)
 * Note: In browser, signing happens via wallet extension
 */
export async function signExtrinsic(
  extrinsic: SubmittableExtrinsic<"promise", ISubmittableResult>,
  signer: any, // Keyring pair or extension signer
  options?: {
    nonce?: number;
    tip?: bigint;
  }
): Promise<SubmittableExtrinsic<"promise", ISubmittableResult>> {
  const signOptions: any = {};

  if (options?.nonce !== undefined) {
    signOptions.nonce = options.nonce;
  }

  if (options?.tip) {
    signOptions.tip = options.tip.toString();
  }

  await extrinsic.signAsync(signer, signOptions);

  return extrinsic;
}

/**
 * Get extrinsic hash
 */
export function getExtrinsicHash(
  extrinsic: SubmittableExtrinsic<"promise", ISubmittableResult>
): string {
  return extrinsic.hash.toHex();
}

/**
 * Estimate extrinsic weight
 */
export async function estimateExtrinsicWeight(
  client: PolkadotClient,
  extrinsic: SubmittableExtrinsic<"promise", ISubmittableResult>,
  address: string
): Promise<bigint> {
  try {
    const dispatchInfo = await extrinsic.paymentInfo(address);
    const info = dispatchInfo as any;
    const weight = BigInt((info.weight?.refTime || info.weight || 0).toString());
    return weight;
  } catch (error) {
    console.error("[TransactionBuilder] Failed to estimate weight:", error);
    throw error;
  }
}
