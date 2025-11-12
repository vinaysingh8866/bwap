/**
 * BalanceDisplay Component (using Typink)
 *
 * Shows wallet balance using typink's useBalance hook
 */

'use client';

import { useMemo } from 'react';
import { usePolkadotWallet } from '@/hooks/use-polkadot-wallet';
import { useBalance } from 'typink';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function BalanceDisplayTypink() {
  const { isConnected, selectedAccount } = usePolkadotWallet();

  // Query balance from Paseo Asset Hub using typink
  const balance = useBalance(selectedAccount?.address ?? '', {
    networkId: 'paseo_asset_hub',
  });

  const formattedBalances = useMemo(() => {
    if (!balance) return null;

    const free = BigInt(balance.free ?? '0');
    const reserved = BigInt(balance.reserved ?? '0');
    const frozen = BigInt(balance.frozen ?? '0');

    const decimals = 10;
    const symbol = 'PAS';

    const formatAmount = (amount: bigint) => {
      return (Number(amount) / Math.pow(10, decimals)).toFixed(4);
    };

    const total = free + reserved;
    const transferable = free > frozen ? free - frozen : 0n;

    return {
      free: `${formatAmount(free)} ${symbol}`,
      reserved: `${formatAmount(reserved)} ${symbol}`,
      frozen: `${formatAmount(frozen)} ${symbol}`,
      total: `${formatAmount(total)} ${symbol}`,
      transferable: `${formatAmount(transferable)} ${symbol}`,
    };
  }, [balance]);

  if (!isConnected || !selectedAccount) {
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
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {formattedBalances ? (
          <>
            {/* Main Balance */}
            <div className="space-y-1">
              <div className="text-3xl font-bold">{formattedBalances.total}</div>
              <div className="text-sm text-muted-foreground">Total Balance</div>
            </div>

            {/* Balance Breakdown */}
            <div className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Transferable</span>
                <span className="font-medium">{formattedBalances.transferable}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Free</span>
                <span className="font-medium">{formattedBalances.free}</span>
              </div>
              {parseFloat(formattedBalances.reserved.split(' ')[0]) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Reserved</span>
                  <span className="font-medium">{formattedBalances.reserved}</span>
                </div>
              )}
              {parseFloat(formattedBalances.frozen.split(' ')[0]) > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Frozen</span>
                  <span className="font-medium">{formattedBalances.frozen}</span>
                </div>
              )}
            </div>

            {/* Debug Info */}
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground">
                Debug: Raw Balance Data
              </summary>
              <div className="mt-2 rounded bg-muted p-2 font-mono text-xs">
                <div>Free: {balance?.free ?? '0'}</div>
                <div>Reserved: {balance?.reserved ?? '0'}</div>
                <div>Frozen: {balance?.frozen ?? '0'}</div>
              </div>
            </details>
          </>
        ) : (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            Loading balance...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
