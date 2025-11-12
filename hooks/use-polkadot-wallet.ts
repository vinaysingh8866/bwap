/**
 * usePolkadotWallet Hook
 *
 * Manages Polkadot wallet connection, account selection, and persistence
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import type { InjectedAccountWithMeta } from '@polkadot/extension-inject/types';
import type { PolkadotChain } from '@/lib/polkadot/types';

export interface WalletState {
  isConnected: boolean;
  isConnecting: boolean;
  accounts: InjectedAccountWithMeta[];
  selectedAccount: InjectedAccountWithMeta | null;
  chain: PolkadotChain;
  error: string | null;
}

export interface UsePolkadotWalletReturn extends WalletState {
  connect: (preferredWallet?: string) => Promise<void>;
  disconnect: () => Promise<void>;
  selectAccount: (address: string) => void;
  switchChain: (chain: PolkadotChain) => void;
}

const STORAGE_KEY = 'polkadot_wallet';

export function usePolkadotWallet(
  initialChain: PolkadotChain = 'paseo-asset-hub'
): UsePolkadotWalletReturn {
  const [state, setState] = useState<WalletState>({
    isConnected: false,
    isConnecting: false,
    accounts: [],
    selectedAccount: null,
    chain: initialChain,
    error: null,
  });

  // Load wallet state from localStorage on mount
  useEffect(() => {
    const loadPersistedWallet = async () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return;

        const { address, chain } = JSON.parse(stored);

        // If chain is not paseo-asset-hub, clear old data
        if (chain !== 'paseo-asset-hub') {
          console.log('[Wallet] Clearing old chain data:', chain);
          localStorage.removeItem(STORAGE_KEY);
          return;
        }

        // Try to reconnect
        const { web3Enable, web3Accounts } = await import('@polkadot/extension-dapp');
        const extensions = await web3Enable('AI Chatbot');

        if (extensions.length === 0) {
          localStorage.removeItem(STORAGE_KEY);
          return;
        }

        const accounts = await web3Accounts();
        const account = accounts.find(acc => acc.address === address);

        if (account) {
          setState(prev => ({
            ...prev,
            isConnected: true,
            accounts,
            selectedAccount: account,
            chain,
          }));
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch (error) {
        console.error('[usePolkadotWallet] Failed to load persisted wallet:', error);
        localStorage.removeItem(STORAGE_KEY);
      }
    };

    loadPersistedWallet();
  }, []);

  // Connect wallet
  const connect = useCallback(async (preferredWallet?: string) => {
    setState(prev => ({ ...prev, isConnecting: true, error: null }));

    try {
      // Dynamic import to avoid SSR issues
      const { web3Enable, web3Accounts } = await import('@polkadot/extension-dapp');

      // Enable the extension
      const extensions = await web3Enable('AI Chatbot');

      if (extensions.length === 0) {
        throw new Error(
          'No Polkadot extension found. Please install Polkadot.js, Talisman, SubWallet, or Enkrypt.'
        );
      }

      // Get all accounts
      const accounts = await web3Accounts();

      if (accounts.length === 0) {
        throw new Error('No accounts found in wallet extension.');
      }

      // Select first account by default
      const selectedAccount = accounts[0];

      // Persist to localStorage
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          address: selectedAccount.address,
          chain: state.chain,
        })
      );

      setState(prev => ({
        ...prev,
        isConnected: true,
        isConnecting: false,
        accounts,
        selectedAccount,
        error: null,
      }));

      // Save to backend
      await fetch('/api/polkadot/wallet/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: selectedAccount.address,
          chain: state.chain,
          source: selectedAccount.meta.source,
        }),
      });
    } catch (error: any) {
      console.error('[usePolkadotWallet] Connection failed:', error);
      setState(prev => ({
        ...prev,
        isConnecting: false,
        error: error?.message || 'Failed to connect wallet',
      }));
      throw error;
    }
  }, [state.chain]);

  // Disconnect wallet
  const disconnect = useCallback(async () => {
    try {
      // Clear localStorage
      localStorage.removeItem(STORAGE_KEY);

      // Update backend
      await fetch('/api/polkadot/wallet/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chain: state.chain,
        }),
      });

      setState({
        isConnected: false,
        isConnecting: false,
        accounts: [],
        selectedAccount: null,
        chain: state.chain,
        error: null,
      });
    } catch (error: any) {
      console.error('[usePolkadotWallet] Disconnect failed:', error);
      throw error;
    }
  }, [state.chain]);

  // Select account
  const selectAccount = useCallback((address: string) => {
    const account = state.accounts.find(acc => acc.address === address);

    if (account) {
      setState(prev => ({ ...prev, selectedAccount: account }));

      // Update localStorage
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          address: account.address,
          chain: state.chain,
        })
      );
    }
  }, [state.accounts, state.chain]);

  // Switch chain
  const switchChain = useCallback((chain: PolkadotChain) => {
    setState(prev => ({ ...prev, chain }));

    if (state.selectedAccount) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          address: state.selectedAccount.address,
          chain,
        })
      );
    }
  }, [state.selectedAccount]);

  return {
    ...state,
    connect,
    disconnect,
    selectAccount,
    switchChain,
  };
}
