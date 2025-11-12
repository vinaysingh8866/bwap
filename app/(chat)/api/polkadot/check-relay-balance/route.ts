/**
 * GET /api/polkadot/check-relay-balance
 *
 * Check if balance is on Paseo relay chain instead of Asset Hub
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getPolkadotClient, fromPlanck } from '@/lib/polkadot/index.server';
import { db } from '@/lib/db';
import { polkadotWallet } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    // Get user's wallet
    const wallet = await db.query.polkadotWallet.findFirst({
      where: and(
        eq(polkadotWallet.userId, session.user.id!),
        eq(polkadotWallet.isActive, true)
      ),
    });

    if (!wallet) {
      return NextResponse.json(
        { error: 'No wallet connected' },
        { status: 400 }
      );
    }

    const results: any = {
      walletAddress: wallet.address,
      chains: {},
    };

    // Check both Paseo relay chain and Asset Hub
    const chainsToCheck = ['paseo', 'paseo-asset-hub'];

    for (const chain of chainsToCheck) {
      try {
        console.log(`[Check] Connecting to ${chain}...`);
        const client = await getPolkadotClient(chain as any);

        // Get chain-specific address
        const chainProperties = await client.api.rpc.system.properties();
        const ss58FormatOption = chainProperties.ss58Format.unwrapOr(42);
        const ss58Format = typeof ss58FormatOption === 'number'
          ? ss58FormatOption
          : ss58FormatOption.toNumber();
        const { decodeAddress, encodeAddress } = await import('@polkadot/util-crypto');
        const publicKey = decodeAddress(wallet.address);
        const chainSpecificAddress = encodeAddress(publicKey, ss58Format);

        // Get chain info
        const chainName = await client.api.rpc.system.chain();

        // Query balance
        const accountInfo = await client.api.query.system.account(chainSpecificAddress);
        const account = accountInfo as any;
        const free = BigInt(account.data.free.toString());
        const reserved = BigInt(account.data.reserved.toString());
        const total = free + reserved;

        results.chains[chain] = {
          chainName: chainName.toString(),
          address: chainSpecificAddress,
          ss58Format,
          balance: {
            free: free.toString(),
            reserved: reserved.toString(),
            total: total.toString(),
            freeFormatted: `${fromPlanck(free, 10)} PAS`,
            totalFormatted: `${fromPlanck(total, 10)} PAS`,
          },
        };

        console.log(`[Check] ${chain}: ${fromPlanck(total, 10)} PAS`);
      } catch (error: any) {
        console.error(`[Check] Error checking ${chain}:`, error);
        results.chains[chain] = {
          error: error.message,
        };
      }
    }

    return NextResponse.json({
      success: true,
      ...results,
    });
  } catch (error: any) {
    console.error('[Check] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to check balance' },
      { status: 500 }
    );
  }
}
