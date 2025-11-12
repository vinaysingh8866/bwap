/**
 * TransactionMonitor Component
 *
 * Displays transaction status and handles signing flow
 */

'use client';

import { useState, useEffect } from 'react';
import { usePolkadotTransaction } from '@/hooks/use-polkadot-transaction';
import { usePolkadotWallet } from '@/hooks/use-polkadot-wallet';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, XCircle, AlertCircle, Loader2, ExternalLink } from 'lucide-react';

interface TransactionMonitorProps {
  transactionData?: {
    extrinsic: string;
    recipient: string;
    amount: string;
    estimatedFee: string;
    chain: string;
  } | null;
  onComplete?: (txHash: string) => void;
  onError?: (error: string) => void;
  autoSign?: boolean;
}

export function TransactionMonitor({
  transactionData,
  onComplete,
  onError,
  autoSign = false,
}: TransactionMonitorProps) {
  const { transaction, signAndSend, reset } = usePolkadotTransaction();
  const { selectedAccount, chain } = usePolkadotWallet();
  const [isSigning, setIsSigning] = useState(false);
  const [hasAutoSigned, setHasAutoSigned] = useState(false);

  const handleSign = async () => {
    if (!transactionData || !selectedAccount) return;

    setIsSigning(true);
    try {
      const txHash = await signAndSend(
        transactionData.extrinsic,
        selectedAccount.address
      );
      onComplete?.(txHash);
    } catch (error: any) {
      onError?.(error?.message || 'Transaction failed');
    } finally {
      setIsSigning(false);
    }
  };

  // Auto-sign effect
  useEffect(() => {
    if (autoSign && !hasAutoSigned && transactionData && selectedAccount) {
      setHasAutoSigned(true);
      handleSign();
    }
  }, [autoSign, hasAutoSigned, transactionData, selectedAccount]);

  const getStatusIcon = () => {
    switch (transaction.status) {
      case 'finalized':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'awaiting_signature':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
      case 'signing':
      case 'broadcasting':
      case 'in_block':
        return <Loader2 className="h-5 w-5 animate-spin text-pink-500" />;
      default:
        return null;
    }
  };

  const getStatusBadge = () => {
    const statusMap: Record<string, { label: string; variant: any }> = {
      idle: { label: 'Idle', variant: 'secondary' },
      building: { label: 'Building', variant: 'secondary' },
      estimated: { label: 'Estimated', variant: 'secondary' },
      awaiting_signature: { label: 'Awaiting Signature', variant: 'default' },
      signing: { label: 'Signing', variant: 'default' },
      broadcasting: { label: 'Broadcasting', variant: 'default' },
      in_block: { label: 'In Block', variant: 'default' },
      finalized: { label: 'Finalized', variant: 'default' },
      error: { label: 'Error', variant: 'destructive' },
    };

    const status = statusMap[transaction.status] || statusMap.idle;
    return <Badge variant={status.variant}>{status.label}</Badge>;
  };

  const getProgress = () => {
    const progressMap: Record<string, number> = {
      idle: 0,
      building: 20,
      estimated: 40,
      awaiting_signature: 50,
      signing: 60,
      broadcasting: 70,
      in_block: 85,
      finalized: 100,
      error: 0,
    };
    return progressMap[transaction.status] || 0;
  };

  const getExplorerUrl = (txHash: string) => {
    const explorers: Record<string, string> = {
      polkadot: 'https://polkadot.subscan.io',
      kusama: 'https://kusama.subscan.io',
      westend: 'https://westend.subscan.io',
    };
    const baseUrl = explorers[chain] || explorers.polkadot;
    return `${baseUrl}/extrinsic/${txHash}`;
  };

  if (!transactionData && transaction.status === 'idle') {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {getStatusIcon()}
            Transaction
          </CardTitle>
          {getStatusBadge()}
        </div>
        <CardDescription>
          {transaction.message || 'Monitor your transaction status'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        <div className="space-y-2">
          <Progress value={getProgress()} className="h-2" />
          <div className="text-xs text-muted-foreground text-right">
            {getProgress()}%
          </div>
        </div>

        {/* Transaction Details */}
        {transactionData && (
          <div className="space-y-2 rounded-md border p-3 text-sm">
            {transactionData.recipient && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">To</span>
                <span className="font-mono text-xs">
                  {transactionData.recipient.slice(0, 8)}...
                  {transactionData.recipient.slice(-8)}
                </span>
              </div>
            )}
            {transactionData.amount && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-medium">{transactionData.amount}</span>
              </div>
            )}
            {transactionData.estimatedFee && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Fee (estimated)</span>
                <span className="font-medium">{transactionData.estimatedFee}</span>
              </div>
            )}
          </div>
        )}

        {/* Sign Button */}
        {transaction.status === 'awaiting_signature' && transactionData && (
          <Button onClick={handleSign} disabled={isSigning} className="w-full">
            {isSigning ? 'Signing...' : 'Sign & Send Transaction'}
          </Button>
        )}

        {/* Transaction Hash */}
        {transaction.txHash && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Transaction Hash</div>
            <div className="flex items-center gap-2 rounded-md bg-muted p-2 font-mono text-xs">
              <span className="flex-1 truncate">{transaction.txHash}</span>
              <a
                href={getExplorerUrl(transaction.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-pink-500 hover:text-pink-600"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}

        {/* Block Hash */}
        {transaction.blockHash && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Block Hash</div>
            <div className="rounded-md bg-muted p-2 font-mono text-xs truncate">
              {transaction.blockHash}
            </div>
          </div>
        )}

        {/* Error */}
        {transaction.error && (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {transaction.error}
          </div>
        )}

        {/* Reset Button */}
        {(transaction.status === 'finalized' || transaction.status === 'error') && (
          <Button onClick={reset} variant="outline" className="w-full">
            Clear
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
