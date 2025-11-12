/**
 * Polkadot Wallet Adapter
 *
 * Client-side adapter for Polkadot browser extension wallets
 * (Polkadot.js, Talisman, SubWallet, etc.)
 *
 * Note: This code runs in the browser only
 */

import { web3Accounts, web3Enable, web3FromAddress } from "@polkadot/extension-dapp";
import type { InjectedAccountWithMeta, InjectedExtension } from "@polkadot/extension-inject/types";
import type { WalletSource, ConnectedWallet } from "./types";

/**
 * Available wallet extensions
 */
export const WALLET_EXTENSIONS: Record<
  WalletSource,
  {
    name: string;
    displayName: string;
    url: string;
  }
> = {
  "polkadot-js": {
    name: "polkadot-js",
    displayName: "Polkadot.js",
    url: "https://polkadot.js.org/extension/",
  },
  talisman: {
    name: "talisman",
    displayName: "Talisman",
    url: "https://talisman.xyz/",
  },
  subwallet: {
    name: "subwallet",
    displayName: "SubWallet",
    url: "https://subwallet.app/",
  },
  enkrypt: {
    name: "enkrypt",
    displayName: "Enkrypt",
    url: "https://www.enkrypt.com/",
  },
};

/**
 * Enable wallet extensions
 */
export async function enableWalletExtensions(
  appName: string = "Polkadot Wallet Agent"
): Promise<InjectedExtension[]> {
  if (typeof window === "undefined") {
    throw new Error("Wallet extensions are only available in the browser");
  }

  try {
    const extensions = await web3Enable(appName);

    if (extensions.length === 0) {
      throw new Error("No wallet extensions found. Please install a Polkadot wallet.");
    }

    console.log(`[WalletAdapter] Enabled ${extensions.length} extension(s)`);

    return extensions;
  } catch (error) {
    console.error("[WalletAdapter] Failed to enable extensions:", error);
    throw error;
  }
}

/**
 * Get all available accounts from extensions
 */
export async function getWalletAccounts(): Promise<InjectedAccountWithMeta[]> {
  if (typeof window === "undefined") {
    throw new Error("Wallet extensions are only available in the browser");
  }

  try {
    const accounts = await web3Accounts();

    if (accounts.length === 0) {
      throw new Error(
        "No accounts found. Please create an account in your wallet extension."
      );
    }

    console.log(`[WalletAdapter] Found ${accounts.length} account(s)`);

    return accounts;
  } catch (error) {
    console.error("[WalletAdapter] Failed to get accounts:", error);
    throw error;
  }
}

/**
 * Connect to wallet
 */
export async function connectWallet(options?: {
  appName?: string;
  preferredSource?: WalletSource;
}): Promise<ConnectedWallet[]> {
  // Enable extensions
  await enableWalletExtensions(options?.appName);

  // Get accounts
  const accounts = await getWalletAccounts();

  // Filter by preferred source if specified
  const filteredAccounts = options?.preferredSource
    ? accounts.filter(
        (account) => account.meta.source === WALLET_EXTENSIONS[options.preferredSource!].name
      )
    : accounts;

  if (filteredAccounts.length === 0) {
    throw new Error(
      options?.preferredSource
        ? `No accounts found for ${WALLET_EXTENSIONS[options.preferredSource].displayName}`
        : "No accounts available"
    );
  }

  // Convert to ConnectedWallet format
  const wallets: ConnectedWallet[] = filteredAccounts.map((account) => ({
    address: account.address,
    name: account.meta.name,
    source: account.meta.source as WalletSource,
    account,
  }));

  return wallets;
}

/**
 * Get signer for an address
 */
export async function getSigner(address: string) {
  if (typeof window === "undefined") {
    throw new Error("Wallet extensions are only available in the browser");
  }

  try {
    const injector = await web3FromAddress(address);
    return injector.signer;
  } catch (error) {
    console.error("[WalletAdapter] Failed to get signer:", error);
    throw new Error(`Failed to get signer for address ${address}`);
  }
}

/**
 * Sign and send transaction
 */
export async function signAndSend(
  extrinsic: any,
  address: string,
  options?: {
    onStatusChange?: (status: string) => void;
    onSuccess?: (result: any) => void;
    onError?: (error: Error) => void;
  }
): Promise<string> {
  const signer = await getSigner(address);

  return new Promise((resolve, reject) => {
    extrinsic
      .signAndSend(address, { signer }, (result: any) => {
        const status = result.status;

        // Update status
        if (options?.onStatusChange) {
          if (status.isInBlock) {
            options.onStatusChange("inBlock");
          } else if (status.isFinalized) {
            options.onStatusChange("finalized");
          } else if (status.isBroadcast) {
            options.onStatusChange("broadcast");
          }
        }

        // Check for errors
        if (result.isError) {
          const error = new Error("Transaction failed");
          if (options?.onError) {
            options.onError(error);
          }
          reject(error);
          return;
        }

        // Transaction finalized
        if (status.isFinalized) {
          const txHash = result.txHash.toHex();

          if (options?.onSuccess) {
            options.onSuccess({
              txHash,
              blockHash: status.asFinalized.toHex(),
              events: result.events,
            });
          }

          resolve(txHash);
        }
      })
      .catch((error: Error) => {
        console.error("[WalletAdapter] Transaction error:", error);
        if (options?.onError) {
          options.onError(error);
        }
        reject(error);
      });
  });
}

/**
 * Check if wallet extension is installed
 */
export function isWalletInstalled(source: WalletSource): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const wallet = WALLET_EXTENSIONS[source];

  // Check for common injection patterns
  const injectedWeb3 = (window as any).injectedWeb3;

  if (!injectedWeb3) {
    return false;
  }

  return !!injectedWeb3[wallet.name];
}

/**
 * Get installed wallet extensions
 */
export function getInstalledWallets(): WalletSource[] {
  if (typeof window === "undefined") {
    return [];
  }

  const sources = Object.keys(WALLET_EXTENSIONS) as WalletSource[];
  return sources.filter((source) => isWalletInstalled(source));
}

/**
 * Open wallet installation page
 */
export function openWalletInstallPage(source: WalletSource): void {
  if (typeof window === "undefined") {
    return;
  }

  const wallet = WALLET_EXTENSIONS[source];
  window.open(wallet.url, "_blank");
}

/**
 * Format address for display (truncate middle)
 */
export function formatAddress(address: string, length = 8): string {
  if (address.length <= length * 2) {
    return address;
  }

  return `${address.slice(0, length)}...${address.slice(-length)}`;
}

/**
 * Disconnect wallet (clear cached data)
 */
export function disconnectWallet(): void {
  // Clear any cached wallet data from localStorage
  if (typeof window !== "undefined") {
    localStorage.removeItem("selectedWalletAddress");
    localStorage.removeItem("selectedWalletSource");
  }

  console.log("[WalletAdapter] Wallet disconnected");
}

/**
 * Save selected wallet to localStorage
 */
export function saveSelectedWallet(wallet: ConnectedWallet): void {
  if (typeof window !== "undefined") {
    localStorage.setItem("selectedWalletAddress", wallet.address);
    localStorage.setItem("selectedWalletSource", wallet.source);
  }
}

/**
 * Get saved wallet from localStorage
 */
export function getSavedWallet(): {
  address: string;
  source: WalletSource;
} | null {
  if (typeof window === "undefined") {
    return null;
  }

  const address = localStorage.getItem("selectedWalletAddress");
  const source = localStorage.getItem("selectedWalletSource") as WalletSource;

  if (!address || !source) {
    return null;
  }

  return { address, source };
}

/**
 * Reconnect to saved wallet
 */
export async function reconnectSavedWallet(): Promise<ConnectedWallet | null> {
  const saved = getSavedWallet();

  if (!saved) {
    return null;
  }

  try {
    const wallets = await connectWallet({
      preferredSource: saved.source,
    });

    const wallet = wallets.find((w) => w.address === saved.address);

    if (!wallet) {
      // Saved wallet not found, clear cache
      disconnectWallet();
      return null;
    }

    return wallet;
  } catch (error) {
    console.error("[WalletAdapter] Failed to reconnect saved wallet:", error);
    disconnectWallet();
    return null;
  }
}
