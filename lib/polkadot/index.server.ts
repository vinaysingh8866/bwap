/**
 * Polkadot Integration Module - Server-Safe Exports
 *
 * This file contains ONLY server-safe exports.
 * NO browser extension or window-dependent code.
 */

// Export types
export type * from "./types";

// Export client (RPC connection - server-safe)
export {
  createPolkadotClient,
  getPolkadotClient,
  disconnectAll,
  getChainConfig,
  getSupportedChains,
  testConnection,
  getCurrentBlockNumber,
  waitForBlocks,
} from "./client";

// Export transaction builder (server-safe)
export {
  buildTransferExtrinsic,
  buildTransferAllExtrinsic,
  buildBondExtrinsic,
  buildNominateExtrinsic,
  buildUnbondExtrinsic,
  buildWithdrawUnbondedExtrinsic,
  buildPayoutStakersExtrinsic,
  buildVoteExtrinsic,
  buildBatchExtrinsic,
  buildBatchAllExtrinsic,
  isValidPolkadotAddress,
  // NOTE: signExtrinsic removed - requires wallet (client-side only)
  getExtrinsicHash,
  estimateExtrinsicWeight,
  toPlanck,
  fromPlanck,
} from "./transaction-builder";

// Export fee estimator (server-safe)
export {
  estimateTransactionFee,
  hasSufficientBalance,
  estimateTransferFee,
  estimateBondFee,
  estimateNominateFee,
  getExistentialDeposit,
  getMaxTransferableAmount,
  formatFeeEstimate,
  compareFees,
  calculateTotalCost,
  estimateBatchFee,
} from "./gas-estimator";

// DO NOT export wallet-adapter - it requires browser extensions
// Use lib/polkadot/index.client.ts for client-side imports
