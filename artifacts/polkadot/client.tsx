/**
 * Polkadot Artifact - Client Component
 *
 * Handles wallet connection and transaction signing on the client-side
 */

'use client';

import { useState, useEffect } from 'react';
import { Artifact } from '@/components/create-artifact';
import type { PolkadotWalletArtifact, PolkadotTransactionArtifact } from './types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle2, XCircle, Wallet, Send } from 'lucide-react';

// Metadata types
type PolkadotWalletMetadata = {
  action?: 'connect' | 'disconnect' | 'switch_chain';
  chain?: string;
  preferredWallet?: string;
  walletStatus?: 'pending' | 'connecting' | 'connected' | 'disconnected' | 'error';
  address?: string;
  source?: string;
  error?: string;
};

type PolkadotTransactionMetadata = {
  transactionId?: string;
  extrinsic?: string;
  recipient?: string;
  amount?: string;
  amountFormatted?: string;
  estimatedFee?: string;
  chain?: string;
  txStatus?: 'building' | 'awaiting_signature' | 'signing' | 'broadcasting' | 'in_block' | 'finalized' | 'error';
  txHash?: string;
  blockNumber?: number;
  blockHash?: string;
  error?: string;
};

// Polkadot Wallet Artifact
export const polkadotWalletArtifact = new Artifact<'polkadot-wallet', PolkadotWalletMetadata>({
  kind: 'polkadot-wallet',
  description: 'Connect to Polkadot wallet extension',
  content: PolkadotWalletComponent,
  actions: [],
  toolbar: [],
  initialize: ({ setMetadata }) => {
    setMetadata({});
  },
  onStreamPart: ({ streamPart, setArtifact, setMetadata }) => {
    if (streamPart.type === 'data-polkadot-wallet') {
      // Don't override title/documentId - those are set by data-kind/data-id/data-title events
      setArtifact((draft) => ({
        ...draft,
        isVisible: true,
      }));
      setMetadata((prev) => ({
        ...prev,
        ...streamPart.data,
      }));
    }
  },
});

// Polkadot Transaction Artifact
export const polkadotTransactionArtifact = new Artifact<'polkadot-transaction', PolkadotTransactionMetadata>({
  kind: 'polkadot-transaction',
  description: 'Sign and send Polkadot transaction',
  content: PolkadotTransactionComponent,
  actions: [],
  toolbar: [],
  initialize: ({ setMetadata }) => {
    setMetadata({});
  },
  onStreamPart: ({ streamPart, setArtifact, setMetadata }) => {
    if (streamPart.type === 'data-polkadot-transaction') {
      // Don't override title/documentId - those are set by data-kind/data-id/data-title events
      setArtifact((draft) => ({
        ...draft,
        isVisible: true,
      }));
      setMetadata((prev) => ({
        ...prev,
        ...streamPart.data,
      }));
    }
  },
});

// Wallet Component
function PolkadotWalletComponent({ metadata, setMetadata }: {
  metadata: PolkadotWalletMetadata;
  setMetadata: React.Dispatch<React.SetStateAction<PolkadotWalletMetadata>>;
  // Other props from ArtifactContent are not used for polkadot wallet
  title?: string;
  content?: string;
  mode?: "edit" | "diff";
  isCurrentVersion?: boolean;
  currentVersionIndex?: number;
  status?: "streaming" | "idle";
  suggestions?: any[];
  onSaveContent?: (updatedContent: string, debounce: boolean) => void;
  isInline?: boolean;
  getDocumentContentById?: (index: number) => string;
  isLoading?: boolean;
}) {
  const [isConnecting, setIsConnecting] = useState(false);
  const chain = metadata?.chain || 'paseo-asset-hub';
  const connectedAddress = metadata?.address || null;
  const error = metadata?.error || null;

  useEffect(() => {
    // Auto-trigger connection when component mounts and action is 'connect'
    if (metadata?.action === 'connect' && metadata?.walletStatus === 'pending' && !isConnecting && !connectedAddress) {
      handleConnect();
    }
  }, [metadata?.action, metadata?.walletStatus]);

  const handleConnect = async () => {
    setIsConnecting(true);
    setMetadata((prev) => ({ ...prev, error: undefined, walletStatus: 'connecting' }));

    try {
      // Dynamic import to avoid SSR issues
      const { web3Enable, web3Accounts } = await import('@polkadot/extension-dapp');

      // Enable extension
      const extensions = await web3Enable('AI Chatbot');

      if (extensions.length === 0) {
        throw new Error('No Polkadot wallet extension found. Please install Polkadot.js, Talisman, or SubWallet.');
      }

      // Get accounts
      const accounts = await web3Accounts();

      if (accounts.length === 0) {
        throw new Error('No accounts found in wallet extension.');
      }

      // Select first account
      const account = accounts[0];

      // Save to backend
      const response = await fetch('/api/polkadot/wallet/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: account.address,
          chain: chain,
          source: account.meta.source,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to save wallet connection to backend');
      }

      console.log('[Wallet] Successfully connected and saved to backend:', result);

      setMetadata((prev) => ({
        ...prev,
        address: account.address,
        source: account.meta.source,
        walletStatus: 'connected',
      }));

      setIsConnecting(false);
    } catch (err: any) {
      console.error('Wallet connection failed:', err);
      setMetadata((prev) => ({
        ...prev,
        error: err.message || 'Failed to connect wallet',
        walletStatus: 'error',
      }));
      setIsConnecting(false);
    }
  };

  const getStatusIcon = () => {
    if (isConnecting) {
      return <Loader2 className="h-5 w-5 animate-spin text-pink-500" />;
    }
    if (connectedAddress) {
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    }
    if (error) {
      return <XCircle className="h-5 w-5 text-red-500" />;
    }
    return <Wallet className="h-5 w-5 text-pink-500" />;
  };

  const getStatusText = () => {
    if (isConnecting) return 'Connecting...';
    if (connectedAddress) return 'Connected';
    if (error) return 'Error';
    return 'Ready to connect';
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {getStatusIcon()}
            Paseo Asset Hub Wallet
          </CardTitle>
          <Badge variant={connectedAddress ? 'default' : 'secondary'}>
            Testnet
          </Badge>
        </div>
        <CardDescription>{getStatusText()}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!connectedAddress && (
          <Button
            onClick={handleConnect}
            disabled={isConnecting}
            className="w-full"
          >
            {isConnecting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Wallet className="mr-2 h-4 w-4" />
                Connect Wallet
              </>
            )}
          </Button>
        )}

        {connectedAddress && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Connected Address</div>
            <div className="rounded-md bg-muted p-3 font-mono text-xs break-all">
              {connectedAddress}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Wallet connected successfully
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Transaction Component
function PolkadotTransactionComponent({ metadata, setMetadata }: {
  metadata: PolkadotTransactionMetadata;
  setMetadata: React.Dispatch<React.SetStateAction<PolkadotTransactionMetadata>>;
  // Other props from ArtifactContent are not used for polkadot transaction
  title?: string;
  content?: string;
  mode?: "edit" | "diff";
  isCurrentVersion?: boolean;
  currentVersionIndex?: number;
  status?: "streaming" | "idle";
  suggestions?: any[];
  onSaveContent?: (updatedContent: string, debounce: boolean) => void;
  isInline?: boolean;
  getDocumentContentById?: (index: number) => string;
  isLoading?: boolean;
}) {
  const [isSigning, setIsSigning] = useState(false);
  const [recipientInput, setRecipientInput] = useState('');
  const [addressError, setAddressError] = useState('');

  // Get transaction data from metadata (with null check)
  const artifact = {
    transactionId: metadata?.transactionId || '',
    extrinsic: metadata?.extrinsic || '',
    recipient: metadata?.recipient || '',
    amount: metadata?.amount || '',
    amountFormatted: metadata?.amountFormatted || '',
    estimatedFee: metadata?.estimatedFee || '',
    chain: metadata?.chain || 'polkadot',
    status: metadata?.txStatus || 'building',
    txHash: metadata?.txHash,
    error: metadata?.error,
  };

  // Validate Polkadot address
  const validateAddress = (address: string): boolean => {
    // Basic validation for Polkadot address format
    const polkadotAddressRegex = /^[1-9A-HJ-NP-Za-km-z]{47,48}$/;
    return polkadotAddressRegex.test(address);
  };

  const handleSign = async () => {
    // If no recipient and no input provided, validate
    if (!artifact.recipient && !recipientInput) {
      setAddressError('Please enter a recipient address');
      return;
    }

    // If input provided, validate it
    if (!artifact.recipient && recipientInput) {
      if (!validateAddress(recipientInput)) {
        setAddressError('Invalid Polkadot address format');
        return;
      }
    }

    const finalRecipient = artifact.recipient || recipientInput;
    setAddressError('');
    setIsSigning(true);
    setMetadata((prev) => ({ ...prev, error: undefined, txStatus: 'signing' }));

    try {
      // Get wallet connection
      const walletResponse = await fetch('/api/polkadot/wallet/connected');
      const { address } = await walletResponse.json();

      if (!address) {
        throw new Error('No wallet connected');
      }

      // Dynamic imports
      const { web3FromAddress } = await import('@polkadot/extension-dapp');
      const { ApiPromise, WsProvider } = await import('@polkadot/api');

      // Get signer
      const injector = await web3FromAddress(address);

      // Connect to chain
      const rpcEndpoints: Record<string, string> = {
        'paseo-asset-hub': 'wss://sys.ibp.network/paseo-assethub',
      };

      const provider = new WsProvider(rpcEndpoints[artifact.chain] || rpcEndpoints['paseo-asset-hub']);
      const api = await ApiPromise.create({ provider });

      let extrinsic;

      // If we have an extrinsic from the server, use it. Otherwise build a new one.
      if (artifact.extrinsic && artifact.recipient) {
        // Deserialize extrinsic from server
        extrinsic = api.tx(artifact.extrinsic);
      } else {
        // Build new extrinsic with user-provided recipient
        extrinsic = api.tx.balances.transferKeepAlive(finalRecipient, artifact.amount);
      }

      setMetadata((prev) => ({ ...prev, txStatus: 'broadcasting', recipient: finalRecipient }));

      // Sign and send
      await new Promise<string>((resolve, reject) => {
        extrinsic
          .signAndSend(address, { signer: injector.signer }, ({ status, txHash }) => {
            const hash = txHash.toString();

            if (status.isInBlock) {
              console.log('Transaction in block:', hash);
              setMetadata((prev) => ({ ...prev, txHash: hash, txStatus: 'in_block' }));
            } else if (status.isFinalized) {
              setMetadata((prev) => ({ ...prev, txHash: hash, txStatus: 'finalized' }));
              api.disconnect();

              // Notify backend
              fetch('/api/polkadot/transaction/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  transactionId: artifact.transactionId,
                  txHash: hash,
                  status: 'finalized',
                }),
              });

              resolve(hash);
            }
          })
          .catch((err) => {
            api.disconnect();
            reject(err);
          });
      });

      setIsSigning(false);
    } catch (err: any) {
      console.error('Transaction signing failed:', err);
      setMetadata((prev) => ({
        ...prev,
        error: err.message || 'Failed to sign transaction',
        txStatus: 'error',
      }));
      setIsSigning(false);

      // Notify backend of error
      fetch('/api/polkadot/transaction/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: artifact.transactionId,
          error: err.message,
        }),
      });
    }
  };

  const getStatusIcon = () => {
    if (isSigning || artifact.status === 'signing' || artifact.status === 'broadcasting') {
      return <Loader2 className="h-5 w-5 animate-spin text-pink-500" />;
    }
    if (artifact.status === 'finalized') {
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    }
    if (artifact.status === 'error') {
      return <XCircle className="h-5 w-5 text-red-500" />;
    }
    return <Send className="h-5 w-5 text-pink-500" />;
  };

  const getStatusBadge = () => {
    const statusMap: Record<string, string> = {
      building: 'Building',
      awaiting_signature: 'Awaiting Signature',
      signing: 'Signing',
      broadcasting: 'Broadcasting',
      in_block: 'In Block',
      finalized: 'Finalized',
      error: 'Error',
    };
    return statusMap[artifact.status] || 'Unknown';
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {getStatusIcon()}
            Polkadot Transaction
          </CardTitle>
          <Badge variant={artifact.status === 'finalized' ? 'default' : 'secondary'}>
            {getStatusBadge()}
          </Badge>
        </div>
        <CardDescription>
          {artifact.status === 'awaiting_signature' && 'Please sign the transaction in your wallet extension'}
          {artifact.status === 'finalized' && 'Transaction confirmed on blockchain'}
          {artifact.status === 'error' && 'Transaction failed'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recipient Address Input - Show if recipient not provided */}
        {!artifact.recipient && artifact.status === 'awaiting_signature' && (
          <div className="space-y-2">
            <Label htmlFor="recipient">Recipient Address</Label>
            <Input
              id="recipient"
              placeholder="Enter Polkadot address (e.g., 5..."
              value={recipientInput}
              onChange={(e) => {
                setRecipientInput(e.target.value);
                setAddressError('');
              }}
              className={addressError ? 'border-red-500' : ''}
            />
            {addressError && (
              <p className="text-sm text-red-500">{addressError}</p>
            )}
          </div>
        )}

        {/* Transaction Details */}
        <div className="space-y-2 rounded-md border p-3 text-sm">
          {artifact.recipient && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">To</span>
              <span className="font-mono text-xs">
                {artifact.recipient.slice(0, 8)}...{artifact.recipient.slice(-8)}
              </span>
            </div>
          )}
          {artifact.amountFormatted && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-medium">{artifact.amountFormatted}</span>
            </div>
          )}
          {artifact.estimatedFee && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Fee (estimated)</span>
              <span className="font-medium">{artifact.estimatedFee}</span>
            </div>
          )}
        </div>

        {/* Sign Button */}
        {artifact.status === 'awaiting_signature' && !isSigning && !artifact.txHash && (
          <Button onClick={handleSign} className="w-full" disabled={!artifact.recipient && !recipientInput}>
            <Send className="mr-2 h-4 w-4" />
            {isSigning ? 'Signing...' : 'Sign & Send Transaction'}
          </Button>
        )}

        {/* Transaction Hash */}
        {artifact.txHash && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Transaction Hash</div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs break-all">
              {artifact.txHash}
            </div>
          </div>
        )}

        {/* Error */}
        {artifact.error && (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {artifact.error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
