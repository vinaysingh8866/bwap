/**
 * GET /api/polkadot/wallet/connected
 *
 * Get currently connected wallet for authenticated user
 */

import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { polkadotWallet } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const wallet = await db.query.polkadotWallet.findFirst({
      where: and(
        eq(polkadotWallet.userId, session.user.id),
        eq(polkadotWallet.isActive, true)
      ),
    });

    if (!wallet) {
      return NextResponse.json(
        { address: null, connected: false },
        { status: 200 }
      );
    }

    return NextResponse.json({
      address: wallet.address,
      chain: wallet.chain,
      connected: true,
    });
  } catch (error: any) {
    console.error('[API] Get connected wallet error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to get wallet' },
      { status: 500 }
    );
  }
}
