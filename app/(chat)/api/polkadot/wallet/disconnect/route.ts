/**
 * POST /api/polkadot/wallet/disconnect
 *
 * Disconnect wallet from database
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { polkadotWallet, bawpState } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { createStateMachine, polkadotManifest } from '@/lib/bawp';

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
    const { chain } = body;

    // Deactivate wallet for this chain
    await db
      .update(polkadotWallet)
      .set({ isActive: false })
      .where(
        and(
          eq(polkadotWallet.userId, session.user.id),
          eq(polkadotWallet.chain, chain)
        )
      );

    // Update BAWP state machine
    const userState = await db.query.bawpState.findFirst({
      where: eq(bawpState.userId, session.user.id),
    });

    if (userState) {
      const stateMachine = createStateMachine({
        manifest: polkadotManifest,
      });

      stateMachine.import({
        currentState: userState.currentState,
        previousState: userState.previousState || undefined,
        history: (userState.history as any) || [],
      });

      // Trigger wallet_disconnected event
      await stateMachine.handleEvent('wallet_disconnected', {});

      // Save updated state
      await db
        .update(bawpState)
        .set({
          currentState: stateMachine.getState(),
          previousState: stateMachine.getPreviousState(),
          history: stateMachine.getHistory() as any,
          updatedAt: new Date(),
        })
        .where(eq(bawpState.userId, session.user.id));
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error: any) {
    console.error('[API] Wallet disconnect error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to disconnect wallet' },
      { status: 500 }
    );
  }
}
