/**
 * useBAWPState Hook
 *
 * Manages BAWP state machine state and transitions
 */

'use client';

import { useState, useEffect, useCallback } from 'react';

export interface BAWPStateData {
  currentState: string;
  previousState?: string;
  availableActions: string[];
  history: Array<{
    from: string;
    to: string;
    event: string;
    timestamp: string;
  }>;
  isLoading: boolean;
  error: string | null;
}

export interface UseBAWPStateReturn extends BAWPStateData {
  refresh: () => Promise<void>;
  canPerformAction: (actionId: string) => boolean;
}

export function useBAWPState(): UseBAWPStateReturn {
  const [state, setState] = useState<BAWPStateData>({
    currentState: 'Disconnected',
    previousState: undefined,
    availableActions: [],
    history: [],
    isLoading: true,
    error: null,
  });

  // Fetch BAWP state from backend
  const fetchState = useCallback(async () => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await fetch('/api/polkadot/bawp/state');

      if (!response.ok) {
        throw new Error('Failed to fetch BAWP state');
      }

      const data = await response.json();

      setState({
        currentState: data.currentState || 'Disconnected',
        previousState: data.previousState,
        availableActions: data.availableActions || [],
        history: data.history || [],
        isLoading: false,
        error: null,
      });
    } catch (error: any) {
      console.error('[useBAWPState] Failed to fetch state:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error?.message || 'Failed to fetch state',
      }));
    }
  }, []);

  // Load state on mount
  useEffect(() => {
    fetchState();
  }, [fetchState]);

  // Check if action is available
  const canPerformAction = useCallback((actionId: string) => {
    return state.availableActions.includes(actionId);
  }, [state.availableActions]);

  return {
    ...state,
    refresh: fetchState,
    canPerformAction,
  };
}

// Hook to listen for BAWP state changes from data stream
export function useBAWPStateStream() {
  const [transition, setTransition] = useState<{
    from: string;
    to: string;
    event: string;
    timestamp: string;
  } | null>(null);

  useEffect(() => {
    // Listen for custom events from data stream handler
    const handleStateChange = (event: CustomEvent) => {
      setTransition(event.detail);
    };

    window.addEventListener('bawp-state-change' as any, handleStateChange);

    return () => {
      window.removeEventListener('bawp-state-change' as any, handleStateChange);
    };
  }, []);

  return transition;
}
