/**
 * POST /api/polkadot/transaction/confirm
 *
 * Confirm transaction was signed and broadcast
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { polkadotTransaction, bawpState } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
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
    const { transactionId, txHash, status: txStatus } = body;

    if (!transactionId || !txHash) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Update transaction in database
    await db
      .update(polkadotTransaction)
      .set({
        txHash,
        status: txStatus || 'confirmed',
        updatedAt: new Date(),
      })
      .where(eq(polkadotTransaction.id, transactionId));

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

      // Trigger transaction_confirmed event
      await stateMachine.handleEvent('transaction_confirmed', { txHash });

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
      txHash,
    });
  } catch (error: any) {
    console.error('[API] Transaction confirm error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to confirm transaction' },
      { status: 500 }
    );
  }
}
