'use client';

import { useBalance } from 'typink';
import { useMemo } from 'react';

export function TypinkBalanceTest({ address }: { address: string }) {
  const balance = useBalance(address, {
    networkId: 'paseo_asset_hub',
  });

  const formattedBalance = useMemo(() => {
    if (!balance) return 'Loading...';

    const free = BigInt(balance.free ?? '0');
    const decimals = 10;
    const formatted = (Number(free) / Math.pow(10, decimals)).toFixed(4);

    return `${formatted} PAS`;
  }, [balance]);

  return (
    <div className="p-4 border rounded">
      <div className="text-sm font-medium">Typink Balance Test</div>
      <div className="text-2xl font-bold">{formattedBalance}</div>
      <div className="text-xs text-muted-foreground mt-2">
        Raw: {balance?.free ?? '0'}
      </div>
    </div>
  );
}
