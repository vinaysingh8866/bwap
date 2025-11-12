/**
 * WalletPanel Component
 *
 * Displays wallet connection status, account selector, and balance
 */

'use client';

import { usePolkadotWallet } from '@/hooks/use-polkadot-wallet';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import type { PolkadotChain } from '@/lib/polkadot/types';

export function WalletPanel() {
  const {
    isConnected,
    isConnecting,
    accounts,
    selectedAccount,
    chain,
    error,
    connect,
    disconnect,
    selectAccount,
    switchChain,
  } = usePolkadotWallet();

  const [showAccountSelector, setShowAccountSelector] = useState(false);

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect();
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
    }
  };

  const handleChainSwitch = (newChain: string) => {
    switchChain(newChain as PolkadotChain);
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-6)}`;
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Polkadot Wallet</span>
          {isConnected && (
            <Badge variant="outline" className="bg-green-500/10 text-green-500">
              Connected
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {isConnected
            ? 'Manage your wallet and view balance'
            : 'Connect your Polkadot wallet to get started'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Chain Display - Fixed to Paseo Asset Hub */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Network</label>
          <div className="rounded-md border px-3 py-2 text-sm">
            Paseo Asset Hub (Testnet)
          </div>
        </div>

        {/* Connection Status */}
        {!isConnected ? (
          <Button
            onClick={handleConnect}
            disabled={isConnecting}
            className="w-full"
          >
            {isConnecting ? 'Connecting...' : 'Connect Wallet'}
          </Button>
        ) : (
          <>
            {/* Account Display */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Account</label>
              {accounts.length > 1 ? (
                <Select
                  value={selectedAccount?.address}
                  onValueChange={selectAccount}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.address} value={account.address}>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {account.meta.name || 'Unnamed Account'}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatAddress(account.address)}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="rounded-md border p-3">
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {selectedAccount?.meta.name || 'Unnamed Account'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {selectedAccount?.address &&
                        formatAddress(selectedAccount.address)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Full Address Display */}
            {selectedAccount && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Full Address</label>
                <div className="rounded-md bg-muted p-2 font-mono text-xs break-all">
                  {selectedAccount.address}
                </div>
              </div>
            )}

            {/* Wallet Source */}
            {selectedAccount && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Wallet Extension</span>
                <span className="font-medium capitalize">
                  {selectedAccount.meta.source}
                </span>
              </div>
            )}

            {/* Debug: Show all accounts */}
            {accounts.length > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">
                  Debug: All Accounts ({accounts.length})
                </summary>
                <div className="mt-2 space-y-2">
                  {accounts.map((account, idx) => (
                    <div key={account.address} className="rounded bg-muted p-2">
                      <div className="font-medium">{idx + 1}. {account.meta.name || 'Unnamed'}</div>
                      <div className="font-mono break-all">{account.address}</div>
                    </div>
                  ))}
                </div>
              </details>
            )}

            {/* Disconnect Button */}
            <Button
              onClick={handleDisconnect}
              variant="outline"
              className="w-full"
            >
              Disconnect
            </Button>
          </>
        )}

        {/* Error Display */}
        {error && (
          <div className="rounded-md bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
