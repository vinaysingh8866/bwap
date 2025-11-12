/**
 * Polkadot Artifact - Server Handlers
 *
 * Emits data stream events for client-side wallet/transaction handling
 */

import type { UIMessageStreamWriter } from 'ai';
import type { ChatMessage } from '@/lib/types';

/**
 * Emit wallet connection request to client
 */
export async function onConnectWallet({
  chain,
  preferredWallet,
  dataStream,
}: {
  chain: string;
  preferredWallet?: string;
  dataStream: UIMessageStreamWriter<ChatMessage>;
}) {
  // First, send standard artifact events
  dataStream.write({
    type: 'data-kind',
    data: 'polkadot-wallet',
  });

  dataStream.write({
    type: 'data-id',
    data: 'polkadot-wallet-' + Date.now(),
  });

  dataStream.write({
    type: 'data-title',
    data: 'Wallet Connection',
  });

  // Then send wallet-specific data
  dataStream.write({
    type: 'data-polkadot-wallet',
    data: {
      action: 'connect',
      chain,
      preferredWallet,
      walletStatus: 'pending',
    },
  });
}

/**
 * Emit transaction signing request to client
 */
export async function onSendTransaction({
  transactionId,
  extrinsic,
  recipient,
  amount,
  amountFormatted,
  estimatedFee,
  chain,
  dataStream,
}: {
  transactionId: string;
  extrinsic: string;
  recipient: string;
  amount: string;
  amountFormatted: string;
  estimatedFee: string;
  chain: string;
  dataStream: UIMessageStreamWriter<ChatMessage>;
}) {
  dataStream.write({
    type: 'data-polkadot-transaction',
    data: {
      transactionId,
      extrinsic,
      recipient,
      amount,
      amountFormatted,
      estimatedFee,
      chain,
      txStatus: 'awaiting_signature',
    },
  });
}

/**
 * Emit wallet disconnection request to client
 */
export async function onDisconnectWallet({
  chain,
  dataStream,
}: {
  chain: string;
  dataStream: UIMessageStreamWriter<ChatMessage>;
}) {
  dataStream.write({
    type: 'data-polkadot-wallet',
    data: {
      action: 'disconnect',
      chain,
      walletStatus: 'pending',
    },
  });
}
