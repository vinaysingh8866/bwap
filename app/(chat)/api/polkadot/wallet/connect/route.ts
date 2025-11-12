/**
 * POST /api/polkadot/wallet/connect
 *
 * Save wallet connection to database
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
    const { address, chain, source } = body;

    console.log('[API] Wallet connect request:', { address, chain, source, userId: session.user.id });

    if (!address || !chain) {
      console.error('[API] Missing required fields:', { address, chain });
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Deactivate existing wallets for this chain
    await db
      .update(polkadotWallet)
      .set({ isActive: false })
      .where(
        and(
          eq(polkadotWallet.userId, session.user.id),
          eq(polkadotWallet.chain, chain)
        )
      );

    // Check if wallet already exists
    const existing = await db.query.polkadotWallet.findFirst({
      where: and(
        eq(polkadotWallet.userId, session.user.id),
        eq(polkadotWallet.address, address),
        eq(polkadotWallet.chain, chain)
      ),
    });

    if (existing) {
      // Reactivate existing wallet
      console.log('[API] Reactivating existing wallet:', existing.id);
      await db
        .update(polkadotWallet)
        .set({ isActive: true })
        .where(eq(polkadotWallet.id, existing.id));
    } else {
      // Create new wallet
      console.log('[API] Creating new wallet entry');
      await db.insert(polkadotWallet).values({
        userId: session.user.id,
        address,
        chain,
        source: source || 'polkadot-js',
        isActive: true,
      });
    }

    console.log('[API] Wallet saved successfully');

    // Update BAWP state machine
    const userState = await db.query.bawpState.findFirst({
      where: eq(bawpState.userId, session.user.id),
    });

    const stateMachine = createStateMachine({
      manifest: polkadotManifest,
    });

    if (userState) {
      stateMachine.import({
        currentState: userState.currentState,
        previousState: userState.previousState || undefined,
        history: (userState.history as any) || [],
      });
    }

    // Trigger wallet_connected event
    await stateMachine.handleEvent('wallet_connected', {
      address,
      chain,
    });

    // Save updated state
    await db
      .insert(bawpState)
      .values({
        userId: session.user.id,
        currentState: stateMachine.getState(),
        previousState: stateMachine.getPreviousState(),
        history: stateMachine.getHistory() as any,
      })
      .onConflictDoUpdate({
        target: bawpState.userId,
        set: {
          currentState: stateMachine.getState(),
          previousState: stateMachine.getPreviousState(),
          history: stateMachine.getHistory() as any,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({
      success: true,
      address,
      chain,
      state: stateMachine.getState(),
    });
  } catch (error: any) {
    console.error('[API] Wallet connect error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to connect wallet' },
      { status: 500 }
    );
  }
}
