/**
 * Polkadot Integration Module
 *
 * Complete Polkadot blockchain integration for AI chatbot
 */

// Export types
export type * from "./types";

// Export client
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

// Export transaction builder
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
  signExtrinsic,
  getExtrinsicHash,
  estimateExtrinsicWeight,
  toPlanck,
  fromPlanck,
} from "./transaction-builder";

// Export fee estimator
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

// Export wallet adapter (client-side only)
export {
  WALLET_EXTENSIONS,
  enableWalletExtensions,
  getWalletAccounts,
  connectWallet,
  getSigner,
  signAndSend,
  isWalletInstalled,
  getInstalledWallets,
  openWalletInstallPage,
  formatAddress,
  disconnectWallet,
  saveSelectedWallet,
  getSavedWallet,
  reconnectSavedWallet,
} from "./wallet-adapter";
