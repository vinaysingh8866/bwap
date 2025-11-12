/**
 * GET /api/polkadot/bawp/state
 *
 * Get BAWP state machine state for current user
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { bawpState } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { createStateMachine, polkadotManifest } from '@/lib/bawp';

export async function GET(request: NextRequest) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const userState = await db.query.bawpState.findFirst({
      where: eq(bawpState.userId, session.user.id),
    });

    if (!userState) {
      // Return initial state
      const stateMachine = createStateMachine({
        manifest: polkadotManifest,
      });

      return NextResponse.json({
        currentState: stateMachine.getState(),
        previousState: null,
        availableActions: stateMachine.getAvailableActions(),
        history: [],
      });
    }

    // Restore state machine
    const stateMachine = createStateMachine({
      manifest: polkadotManifest,
    });

    stateMachine.import({
      currentState: userState.currentState,
      previousState: userState.previousState || undefined,
      history: (userState.history as any) || [],
    });

    return NextResponse.json({
      currentState: stateMachine.getState(),
      previousState: stateMachine.getPreviousState(),
      availableActions: stateMachine.getAvailableActions(),
      history: stateMachine.getHistory(),
    });
  } catch (error: any) {
    console.error('[API] BAWP state error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to get BAWP state' },
      { status: 500 }
    );
  }
}
