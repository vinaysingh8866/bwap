/**
 * PolkadotSidebar Component
 *
 * Integrates wallet panel, balance display, and transaction monitor
 */

'use client';

import { WalletPanel } from './wallet-panel';
import { BalanceDisplayTypink } from './balance-display-typink';
import { TransactionMonitor } from './transaction-monitor';
import { useState, useEffect } from 'react';
import { usePolkadotWallet } from '@/hooks/use-polkadot-wallet';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function PolkadotSidebar() {
  const { isConnected } = usePolkadotWallet();
  const [transactionData, setTransactionData] = useState<any>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [autoSign, setAutoSign] = useState(false);

  // Listen for transaction updates from data stream
  useEffect(() => {
    const handleTxUpdate = (event: CustomEvent) => {
      const data = event.detail;

      if (data.requiresSignature) {
        setTransactionData({
          extrinsic: data.extrinsic,
          recipient: data.recipient,
          amount: data.amount,
          estimatedFee: data.estimatedFee,
          chain: data.chain,
        });
        // Auto-open sidebar when signature is needed
        setIsOpen(true);
        // Trigger auto-sign
        setAutoSign(true);
      }
    };

    window.addEventListener('polkadot-tx-update' as any, handleTxUpdate);

    return () => {
      window.removeEventListener('polkadot-tx-update' as any, handleTxUpdate);
    };
  }, []);

  const handleTxComplete = (txHash: string) => {
    console.log('Transaction completed:', txHash);
    setTransactionData(null);
    setAutoSign(false);
  };

  const handleTxError = (error: string) => {
    console.error('Transaction error:', error);
    setAutoSign(false);
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <Wallet className="h-4 w-4" />
          {isConnected && (
            <Badge
              variant="default"
              className="absolute -top-1 -right-1 h-3 w-3 p-0 bg-green-500"
            />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Polkadot Wallet</SheetTitle>
          <SheetDescription>
            Manage your wallet and blockchain interactions
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Wallet Connection Panel */}
          <WalletPanel />

          {/* Balance Display (only when connected) */}
          {isConnected && <BalanceDisplayTypink />}

          {/* Transaction Monitor (only when there's a transaction) */}
          {transactionData && (
            <TransactionMonitor
              transactionData={transactionData}
              onComplete={handleTxComplete}
              onError={handleTxError}
              autoSign={autoSign}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
