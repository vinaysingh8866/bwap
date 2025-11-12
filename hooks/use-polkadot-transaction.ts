/**
 * usePolkadotTransaction Hook
 *
 * Manages transaction signing, submission, and monitoring
 */

'use client';

import { useState, useCallback } from 'react';
import type { PolkadotChain } from '@/lib/polkadot/types';

export type TransactionStatus =
  | 'idle'
  | 'building'
  | 'estimated'
  | 'awaiting_signature'
  | 'signing'
  | 'broadcasting'
  | 'in_block'
  | 'finalized'
  | 'error';

export interface TransactionState {
  status: TransactionStatus;
  message?: string;
  extrinsic?: string;
  txHash?: string;
  estimatedFee?: string;
  blockHash?: string;
  error?: string;
}

export interface UsePolkadotTransactionReturn {
  transaction: TransactionState;
  signAndSend: (extrinsic: string, senderAddress: string) => Promise<string>;
  reset: () => void;
}

export function usePolkadotTransaction(): UsePolkadotTransactionReturn {
  const [transaction, setTransaction] = useState<TransactionState>({
    status: 'idle',
  });

  // Sign and send transaction
  const signAndSend = useCallback(async (extrinsicHex: string, senderAddress: string) => {
    setTransaction({ status: 'signing', message: 'Signing transaction...' });

    try {
      // Dynamic import to avoid SSR issues
      const { web3FromAddress } = await import('@polkadot/extension-dapp');
      const { ApiPromise, WsProvider } = await import('@polkadot/api');

      // Get injector for signing
      const injector = await web3FromAddress(senderAddress);

      // Connect to Polkadot (we need the API to deserialize the extrinsic)
      const provider = new WsProvider('wss://rpc.polkadot.io');
      const api = await ApiPromise.create({ provider });

      // Deserialize the extrinsic
      const extrinsic = api.tx(extrinsicHex);

      setTransaction({ status: 'broadcasting', message: 'Broadcasting transaction...' });

      // Sign and send
      return new Promise<string>((resolve, reject) => {
        extrinsic
          .signAndSend(senderAddress, { signer: injector.signer }, ({ status, txHash, events }) => {
            const hash = txHash.toString();

            if (status.isInBlock) {
              setTransaction({
                status: 'in_block',
                message: `Transaction included in block ${status.asInBlock.toString()}`,
                txHash: hash,
                blockHash: status.asInBlock.toString(),
              });
            } else if (status.isFinalized) {
              setTransaction({
                status: 'finalized',
                message: `Transaction finalized in block ${status.asFinalized.toString()}`,
                txHash: hash,
                blockHash: status.asFinalized.toString(),
              });

              // Disconnect and resolve
              api.disconnect();
              resolve(hash);
            } else if (status.isDropped || status.isInvalid || status.isFinalityTimeout) {
              const error = `Transaction failed: ${status.type}`;
              setTransaction({
                status: 'error',
                error,
              });
              api.disconnect();
              reject(new Error(error));
            }
          })
          .catch((error: any) => {
            const errorMessage = error?.message || 'Transaction failed';
            setTransaction({
              status: 'error',
              error: errorMessage,
            });
            api.disconnect();
            reject(error);
          });
      });
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to sign transaction';
      setTransaction({
        status: 'error',
        error: errorMessage,
      });
      throw error;
    }
  }, []);

  // Reset transaction state
  const reset = useCallback(() => {
    setTransaction({ status: 'idle' });
  }, []);

  return {
    transaction,
    signAndSend,
    reset,
  };
}

// Hook to monitor transaction updates from data stream
export function useTransactionStream() {
  const [update, setUpdate] = useState<TransactionState | null>(null);

  return update;
}
