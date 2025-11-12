/**
 * Polkadot Integration Types
 *
 * Type definitions for Polkadot blockchain integration
 */

import type { ApiPromise } from "@polkadot/api";
import type { SubmittableExtrinsic } from "@polkadot/api/types";
import type { InjectedAccountWithMeta } from "@polkadot/extension-inject/types";

/**
 * Supported Polkadot chains
 */
export type PolkadotChain = "paseo-asset-hub" | "paseo";

/**
 * Chain configuration
 */
export interface ChainConfig {
  name: string;
  chainId: string;
  rpcEndpoints: string[];
  explorer: string;
  nativeToken: {
    symbol: string;
    decimals: number;
  };
}

/**
 * Polkadot API client instance
 */
export interface PolkadotClient {
  api: ApiPromise;
  chain: PolkadotChain;
  isConnected: boolean;
  disconnect: () => Promise<void>;
}

/**
 * Account balance information
 */
export interface AccountBalance {
  free: bigint;
  reserved: bigint;
  frozen: bigint;
  total: bigint;
  transferable: bigint;
}

/**
 * Account balance (formatted for display)
 */
export interface FormattedBalance {
  free: string;
  reserved: string;
  frozen: string;
  total: string;
  transferable: string;
  symbol: string;
  decimals: number;
}

/**
 * Transaction parameters for transfer
 */
export interface TransferParams {
  recipient: string;
  amount: string; // In human-readable format (e.g., "5.5")
  memo?: string;
}

/**
 * Transaction fee estimate
 */
export interface FeeEstimate {
  partialFee: bigint;
  weight: bigint;
  formatted: string;
  symbol: string;
}

/**
 * Transaction status
 */
export type TransactionStatus =
  | "building"
  | "ready"
  | "signed"
  | "broadcast"
  | "inBlock"
  | "finalized"
  | "error";

/**
 * Transaction result
 */
export interface TransactionResult {
  hash: string;
  blockHash?: string;
  blockNumber?: number;
  extrinsicIndex?: string;
  status: TransactionStatus;
  events?: any[];
  fee?: bigint;
  error?: string;
}

/**
 * Wallet source (browser extensions)
 */
export type WalletSource = "polkadot-js" | "talisman" | "subwallet" | "enkrypt";

/**
 * Connected wallet information
 */
export interface ConnectedWallet {
  address: string;
  name?: string;
  source: WalletSource;
  account?: InjectedAccountWithMeta;
}

/**
 * Staking information
 */
export interface StakingInfo {
  active: bigint;
  total: bigint;
  unlocking: Array<{
    amount: bigint;
    era: number;
  }>;
  nominations?: string[];
  rewards?: bigint;
}

/**
 * Nomination targets
 */
export interface NominationTargets {
  targets: string[];
  amount: bigint;
}

/**
 * Referendum vote
 */
export interface ReferendumVote {
  referendumIndex: number;
  vote: "aye" | "nay";
  conviction?: string;
  amount?: bigint;
}

/**
 * Transaction builder options
 */
export interface TransactionOptions {
  tip?: bigint;
  nonce?: number;
  era?: number;
}

/**
 * Block information
 */
export interface BlockInfo {
  number: number;
  hash: string;
  parentHash: string;
  timestamp?: number;
  extrinsics: number;
}

/**
 * Event monitor callback
 */
export type EventCallback = (event: {
  section: string;
  method: string;
  data: any[];
  blockNumber?: number;
  blockHash?: string;
}) => void;

/**
 * Subscription cleanup function
 */
export type UnsubscribeFn = () => void;
