/**
 * Polkadot Integration Module - Client-Only Exports
 *
 * This file contains client-side only exports.
 * Use ONLY in 'use client' components or client-side code.
 */

'use client';

// Re-export all server-safe exports
export * from './index.server';

// Export wallet adapter (CLIENT-SIDE ONLY)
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
