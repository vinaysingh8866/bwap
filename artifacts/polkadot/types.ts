/**
 * Polkadot Artifact Types
 */

export type PolkadotArtifactKind = 'polkadot-wallet' | 'polkadot-transaction';

export interface PolkadotWalletArtifact {
  kind: 'polkadot-wallet';
  action: 'connect' | 'disconnect' | 'switch_chain';
  chain: 'polkadot' | 'kusama' | 'westend';
  preferredWallet?: string;
  status: 'pending' | 'connecting' | 'connected' | 'disconnected' | 'error';
  address?: string;
  error?: string;
}

export interface PolkadotTransactionArtifact {
  kind: 'polkadot-transaction';
  transactionId: string;
  extrinsic: string;
  recipient: string;
  amount: string;
  amountFormatted: string;
  estimatedFee: string;
  chain: string;
  status: 'building' | 'awaiting_signature' | 'signing' | 'broadcasting' | 'in_block' | 'finalized' | 'error';
  txHash?: string;
  blockHash?: string;
  error?: string;
}

export type PolkadotArtifact = PolkadotWalletArtifact | PolkadotTransactionArtifact;
