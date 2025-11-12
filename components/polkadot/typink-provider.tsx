'use client';

import { TypinkProvider, paseo, paseoAssetHub } from 'typink';

export function PolkadotTypinkProvider({ children }: { children: React.ReactNode }) {
  return (
    <TypinkProvider
      appName="AI Chatbot with BAWP"
      supportedNetworks={[paseo, paseoAssetHub]}
      defaultNetworkIds={['paseo', 'paseo_asset_hub']}
    >
      {children}
    </TypinkProvider>
  );
}
