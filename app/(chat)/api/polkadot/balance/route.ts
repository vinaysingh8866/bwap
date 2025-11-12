/**
 * POST /api/polkadot/balance
 *
 * Get balance for a Polkadot address
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getPolkadotClient, fromPlanck } from '@/lib/polkadot/index.server';
import type { PolkadotChain } from '@/lib/polkadot/types';

export async function POST(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { address, chain } = body;

    console.log('[API] Balance check request:', { address, chain, userId: session.user.id });

    if (!address || !chain) {
      console.error('[API] Missing required fields:', { address, chain });
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Connect to Polkadot
    console.log('[API] Connecting to chain:', chain);
    const client = await getPolkadotClient(chain as PolkadotChain);
    console.log('[API] Connected successfully, querying balance...');

    // Get the chain's SS58 prefix and re-encode the address
    const chainProperties = await client.api.rpc.system.properties();
    const ss58FormatOption = chainProperties.ss58Format.unwrapOr(42);
    const ss58Format = typeof ss58FormatOption === 'number'
      ? ss58FormatOption
      : ss58FormatOption.toNumber();

    console.log('[API] Chain SS58 format:', ss58Format);
    console.log('[API] Original address:', address);

    // Re-encode address for this specific chain
    const { decodeAddress, encodeAddress } = await import('@polkadot/util-crypto');
    const publicKey = decodeAddress(address);
    const chainSpecificAddress = encodeAddress(publicKey, ss58Format);

    console.log('[API] Chain-specific address:', chainSpecificAddress);

    // Use the chain-specific address for queries
    let addressToCheck = chainSpecificAddress;

    // For Asset Hub, we need to check if there's a native asset
    // Asset Hub parachains typically have asset ID 1 or use the relay chain token
    let free = 0n;
    let reserved = 0n;
    let frozen = 0n;
    let decimals = 10;
    let symbol = "PAS";

    // First try to get native balance from system.account
    const accountInfo = await client.api.query.system.account(addressToCheck);
    const account = accountInfo as any;

    console.log('[API] System account info:', JSON.stringify(account.toHuman(), null, 2));

    const systemFree = BigInt(account.data.free.toString());
    const systemReserved = BigInt(account.data.reserved.toString());
    const systemFrozen = BigInt(account.data.frozen?.toString() || "0");

    console.log('[API] System balances:', {
      free: systemFree.toString(),
      reserved: systemReserved.toString(),
      frozen: systemFrozen.toString()
    });

    // Check if there's an assets pallet and query different asset IDs
    if (client.api.query.assets) {
      try {
        console.log('[API] Checking assets pallet...');

        // Try asset IDs: 1, 0, 10, 1984 (common asset IDs on Asset Hub chains)
        const assetIdsToTry = [1, 0, 10, 1984];
        let foundAsset = false;

        for (const assetId of assetIdsToTry) {
          try {
            console.log(`[API] Checking asset ID ${assetId}...`);
            const assetBalance = await client.api.query.assets.account(assetId, addressToCheck);

            if ((assetBalance as any).isSome) {
              const balance = (assetBalance as any).unwrap() as any;
              const balanceValue = BigInt(balance.balance.toString());

              console.log(`[API] Asset ${assetId} balance:`, balanceValue.toString());

              if (balanceValue > 0n) {
                free = balanceValue;
                frozen = BigInt(balance.frozen?.toString() || balance.isFrozen?.toString() || "0");

                // Get asset metadata
                const assetMetadata = await client.api.query.assets.metadata(assetId);
                const metadata = assetMetadata as any;
                symbol = metadata.symbol.toHuman() || "PAS";
                decimals = metadata.decimals.toNumber?.() || parseInt(metadata.decimals.toString()) || 10;

                console.log(`[API] Found balance in asset ${assetId}:`, { symbol, decimals, balance: free.toString() });
                foundAsset = true;
                break;
              }
            }
          } catch (assetError) {
            console.log(`[API] Asset ID ${assetId} not found or error:`, assetError);
          }
        }

        if (!foundAsset) {
          console.log('[API] No asset balance found in any asset ID, using system balance');
          free = systemFree;
          reserved = systemReserved;
          frozen = systemFrozen;
        }
      } catch (error) {
        console.log('[API] Error querying assets pallet:', error);
        // Fall back to system balance
        free = systemFree;
        reserved = systemReserved;
        frozen = systemFrozen;
      }
    } else {
      console.log('[API] No assets pallet found, using system balance');
      free = systemFree;
      reserved = systemReserved;
      frozen = systemFrozen;
    }

    const total = free + reserved;
    console.log('[API] Final balances:', { free: free.toString(), reserved: reserved.toString(), frozen: frozen.toString(), symbol, decimals });

    // Calculate transferable (free - frozen)
    const transferable = free > frozen ? free - frozen : 0n;

    // Format balances for display
    const formatted = {
      free: `${fromPlanck(free, decimals)} ${symbol}`,
      reserved: `${fromPlanck(reserved, decimals)} ${symbol}`,
      frozen: `${fromPlanck(frozen, decimals)} ${symbol}`,
      total: `${fromPlanck(total, decimals)} ${symbol}`,
      transferable: `${fromPlanck(transferable, decimals)} ${symbol}`,
    };

    console.log('[API] Balance fetched successfully:', { address: addressToCheck, symbol, total: formatted.total });

    return NextResponse.json({
      success: true,
      address: addressToCheck,
      chain,
      balances: {
        free: free.toString(),
        reserved: reserved.toString(),
        frozen: frozen.toString(),
        total: total.toString(),
        transferable: transferable.toString(),
      },
      formatted,
      symbol,
      decimals,
    });
  } catch (error: any) {
    console.error('[API] Balance check error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to check balance' },
      { status: 500 }
    );
  }
}
