'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle2, XCircle, Send } from 'lucide-react';

interface PolkadotTransactionCardProps {
  transactionId?: string;
  extrinsic?: string | null;
  recipient?: string | null;
  amount?: string;
  amountFormatted?: string;
  estimatedFee?: string;
  chain?: string;
}

export function PolkadotTransactionCard({
  transactionId = '',
  extrinsic = null,
  recipient = null,
  amount = '',
  amountFormatted = '',
  estimatedFee = '',
  chain = 'paseo-asset-hub',
}: PolkadotTransactionCardProps) {
  const [isSigning, setIsSigning] = useState(false);
  const [recipientInput, setRecipientInput] = useState('');
  const [addressError, setAddressError] = useState('');
  const [txStatus, setTxStatus] = useState<'awaiting_signature' | 'signing' | 'broadcasting' | 'in_block' | 'finalized' | 'error'>('awaiting_signature');
  const [txHash, setTxHash] = useState('');
  const [error, setError] = useState('');

  const validateAddress = (address: string): boolean => {
    const polkadotAddressRegex = /^[1-9A-HJ-NP-Za-km-z]{47,48}$/;
    return polkadotAddressRegex.test(address);
  };

  const handleSign = async () => {
    if (!recipient && !recipientInput) {
      setAddressError('Please enter a recipient address');
      return;
    }

    if (!recipient && recipientInput && !validateAddress(recipientInput)) {
      setAddressError('Invalid Polkadot address format');
      return;
    }

    const finalRecipient = recipient || recipientInput;
    setAddressError('');
    setIsSigning(true);
    setTxStatus('signing');
    setError('');

    try {
      const walletResponse = await fetch('/api/polkadot/wallet/connected');
      const { address } = await walletResponse.json();

      if (!address) {
        throw new Error('No wallet connected');
      }

      const { web3FromAddress } = await import('@polkadot/extension-dapp');
      const { ApiPromise, WsProvider } = await import('@polkadot/api');

      const injector = await web3FromAddress(address);

      const rpcEndpoints: Record<string, string> = {
        'paseo-asset-hub': 'wss://sys.ibp.network/asset-hub-paseo',
      };

      const provider = new WsProvider(rpcEndpoints[chain] || rpcEndpoints['paseo-asset-hub']);
      const api = await ApiPromise.create({ provider });

      let extrinsicToSign;

      if (extrinsic && recipient) {
        // Use pre-built extrinsic from server
        extrinsicToSign = api.tx(extrinsic);
      } else {
        // Build new extrinsic - need to convert amount to planck
        const chainProperties = await api.rpc.system.properties();
        const decimalsRaw = chainProperties.tokenDecimals;
        const decimals = Array.isArray(decimalsRaw) ? decimalsRaw[0] : decimalsRaw || 10;

        // Convert amount to planck (smallest unit)
        const amountInPlanck = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, decimals)));

        extrinsicToSign = api.tx.balances.transferKeepAlive(finalRecipient, amountInPlanck.toString());
      }

      setTxStatus('broadcasting');

      await new Promise<string>((resolve, reject) => {
        extrinsicToSign
          .signAndSend(address, { signer: injector.signer }, ({ status, txHash: hash }) => {
            const hashStr = hash.toString();

            if (status.isInBlock) {
              setTxHash(hashStr);
              setTxStatus('in_block');
            } else if (status.isFinalized) {
              setTxHash(hashStr);
              setTxStatus('finalized');
              api.disconnect();

              if (transactionId) {
                fetch('/api/polkadot/transaction/confirm', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    transactionId,
                    txHash: hashStr,
                    status: 'finalized',
                  }),
                });
              }

              resolve(hashStr);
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
      console.error('Error details:', {
        message: err.message,
        stack: err.stack,
        name: err.name,
      });

      setError(err.message || 'Failed to sign transaction');
      setTxStatus('error');
      setIsSigning(false);

      if (transactionId) {
        fetch('/api/polkadot/transaction/error', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transactionId,
            error: err.message,
          }),
        });
      }
    }
  };

  const getStatusIcon = () => {
    if (isSigning || txStatus === 'signing' || txStatus === 'broadcasting') {
      return <Loader2 className="h-5 w-5 animate-spin text-pink-500" />;
    }
    if (txStatus === 'finalized') {
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    }
    if (txStatus === 'error') {
      return <XCircle className="h-5 w-5 text-red-500" />;
    }
    return <Send className="h-5 w-5 text-pink-500" />;
  };

  const getStatusBadge = () => {
    const statusMap: Record<string, string> = {
      awaiting_signature: 'Awaiting Signature',
      signing: 'Signing',
      broadcasting: 'Broadcasting',
      in_block: 'In Block',
      finalized: 'Finalized',
      error: 'Error',
    };
    return statusMap[txStatus] || 'Unknown';
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {getStatusIcon()}
            Transaction
          </CardTitle>
          <Badge variant={txStatus === 'finalized' ? 'default' : 'secondary'}>
            {getStatusBadge()}
          </Badge>
        </div>
        <CardDescription>
          {txStatus === 'awaiting_signature' && 'Please review and sign the transaction'}
          {txStatus === 'finalized' && 'Transaction confirmed on blockchain'}
          {txStatus === 'error' && 'Transaction failed'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recipient Address Input - Show if recipient not provided */}
        {!recipient && txStatus === 'awaiting_signature' && (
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
          {recipient && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">To</span>
              <span className="font-mono text-xs">
                {recipient.slice(0, 8)}...{recipient.slice(-8)}
              </span>
            </div>
          )}
          {amountFormatted && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-medium">{amountFormatted}</span>
            </div>
          )}
          {estimatedFee && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Fee (estimated)</span>
              <span className="font-medium">{estimatedFee}</span>
            </div>
          )}
        </div>

        {/* Sign Button */}
        {txStatus === 'awaiting_signature' && !isSigning && !txHash && (
          <Button onClick={handleSign} className="w-full" disabled={!recipient && !recipientInput}>
            <Send className="mr-2 h-4 w-4" />
            {isSigning ? 'Signing...' : 'Sign & Send Transaction'}
          </Button>
        )}

        {/* Transaction Hash */}
        {txHash && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Transaction Hash</div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs break-all">
              {txHash}
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
