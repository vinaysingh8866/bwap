/**
 * BalanceDisplay Component
 *
 * Shows wallet balance with refresh capability
 */

'use client';

import { useState, useEffect } from 'react';
import { usePolkadotWallet } from '@/hooks/use-polkadot-wallet';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { RefreshCw } from 'lucide-react';

interface BalanceData {
  free: string;
  reserved: string;
  frozen: string;
  total: string;
  transferable: string;
}

export function BalanceDisplay() {
  const { isConnected, selectedAccount, chain } = usePolkadotWallet();
  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [symbol, setSymbol] = useState<string>('PAS');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBalance = async () => {
    if (!isConnected || !selectedAccount) return;

    setIsLoading(true);
    setError(null);

    try {
      console.log('[BalanceDisplay] Fetching balance for:', { address: selectedAccount.address, chain });

      const response = await fetch('/api/polkadot/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: selectedAccount.address,
          chain,
        }),
      });

      const data = await response.json();
      console.log('[BalanceDisplay] Response:', data);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch balance');
      }

      setBalance(data.formatted);
      setSymbol(data.symbol);
      console.log('[BalanceDisplay] Balance updated:', data.formatted);
    } catch (error: any) {
      console.error('[BalanceDisplay] Failed to fetch balance:', error);
      setError(error?.message || 'Failed to fetch balance');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch balance on mount and when account/chain changes
  useEffect(() => {
    fetchBalance();
  }, [isConnected, selectedAccount?.address, chain]);

  if (!isConnected) {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Balance</CardTitle>
            <CardDescription>Your Paseo Asset Hub balance</CardDescription>
          </div>
          <Button
            onClick={fetchBalance}
            disabled={isLoading}
            variant="ghost"
            size="icon"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        ) : balance ? (
          <>
            {/* Main Balance */}
            <div className="space-y-1">
              <div className="text-3xl font-bold">{balance.total}</div>
              <div className="text-sm text-muted-foreground">Total Balance</div>
            </div>

            {/* Balance Breakdown */}
            <div className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Transferable</span>
                <span className="font-medium">{balance.transferable}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Free</span>
                <span className="font-medium">{balance.free}</span>
              </div>
              {parseFloat(balance.reserved.split(' ')[0]) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Reserved</span>
                  <span className="font-medium">{balance.reserved}</span>
                </div>
              )}
              {parseFloat(balance.frozen.split(' ')[0]) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Frozen</span>
                  <span className="font-medium">{balance.frozen}</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            {isLoading ? 'Loading balance...' : 'No balance data'}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
