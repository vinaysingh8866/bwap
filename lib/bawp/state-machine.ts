/**
 * BAWP State Machine Engine
 *
 * A modular, reusable state machine implementation for the Blockchain Agent
 * Workflow Protocol (BAWP). This implementation is framework-agnostic and can
 * be used in any TypeScript/JavaScript project.
 *
 * Features:
 * - Type-safe state transitions
 * - Event-driven architecture
 * - Extensible condition checking
 * - State persistence support
 * - Debug mode for development
 *
 * @example
 * ```typescript
 * const manifest = await loadBAWPManifest();
 * const stateMachine = new BAWPStateMachine({ manifest });
 *
 * stateMachine.on('stateChanged', (change) => {
 *   console.log(`Transitioned from ${change.from} to ${change.to}`);
 * });
 *
 * await stateMachine.handleEvent('wallet_connected', { address: '...' });
 * ```
 */

import type {
  BAWPManifest,
  StateDefinition,
  TransitionRule,
  Condition,
  HistoryEntry,
  StateSnapshot,
  TransitionResult,
  StateChangeListener,
  StateMachineConfig,
  ConditionChecker,
  IStateMachine,
} from "./types";

/**
 * Default condition checkers
 */
const defaultConditionCheckers: Record<string, ConditionChecker> = {
  /**
   * Check if wallet is connected with minimum balance
   */
  wallet_check: async (condition, data) => {
    const balance = data?.balance ?? 0;
    const minimumBalance = condition.minimumBalance ?? 0;
    return balance >= minimumBalance;
  },

  /**
   * Check if balance meets minimum requirement
   */
  balance: async (condition, data) => {
    const balance = data?.balance ?? 0;
    const minimum = condition.minimum ?? 0;
    return balance >= minimum;
  },

  /**
   * Validate Polkadot address format (SS58)
   */
  address_valid: async (condition, data) => {
    const address = data?.address ?? condition.address;
    if (!address) return false;
    return /^[1-9A-HJ-NP-Za-km-z]{47,48}$/.test(address);
  },

  /**
   * Check if amount meets minimum stake requirement
   */
  minimum_stake: async (condition, data) => {
    const amount = data?.amount ?? 0;
    const minimum = condition.minimum ?? 0;
    return amount >= minimum;
  },

  /**
   * Check allowance for token spending
   */
  allowance_check: async (condition, data) => {
    const allowance = data?.allowance ?? 0;
    const minimumAllowance = condition.minimumAllowance;

    if (minimumAllowance === "unlimited") {
      // Check if allowance is max uint256
      return allowance === BigInt(2 ** 256 - 1);
    }

    return allowance >= (minimumAllowance ?? 0);
  },
};

/**
 * BAWP State Machine
 *
 * This class implements a complete state machine based on the BAWP specification.
 * It can be used standalone or integrated into larger applications.
 */
export class BAWPStateMachine implements IStateMachine {
  private currentState: string;
  private previousState?: string;
  private readonly manifest: BAWPManifest;
  private stateHistory: HistoryEntry[];
  private eventListeners: Map<string, StateChangeListener[]>;
  private conditionCheckers: Map<string, ConditionChecker>;
  private debug: boolean;
  private context: any;

  constructor(config: StateMachineConfig) {
    this.manifest = config.manifest;
    this.currentState = config.initialState || config.manifest.initial;
    this.stateHistory = [
      {
        state: this.currentState,
        timestamp: new Date(),
      },
    ];
    this.eventListeners = new Map();
    this.debug = config.debug ?? false;
    this.context = config.context ?? {};

    // Initialize condition checkers
    this.conditionCheckers = new Map();
    Object.entries(defaultConditionCheckers).forEach(([type, checker]) => {
      this.conditionCheckers.set(type, checker);
    });

    // Add custom condition checkers
    if (config.conditionCheckers) {
      Object.entries(config.conditionCheckers).forEach(([type, checker]) => {
        this.conditionCheckers.set(type, checker);
      });
    }

    this.log("State machine initialized", {
      initialState: this.currentState,
      manifest: this.manifest.protocol.name,
    });
  }

  /**
   * Get current state
   */
  getState(): string {
    return this.currentState;
  }

  /**
   * Get previous state
   */
  getPreviousState(): string | undefined {
    return this.previousState;
  }

  /**
   * Get state definition
   */
  getStateDefinition(stateName?: string): StateDefinition | undefined {
    const state = stateName || this.currentState;
    return this.manifest.states[state];
  }

  /**
   * Get available actions for current state
   */
  getAvailableActions(): string[] {
    const stateDefinition = this.getStateDefinition();
    return stateDefinition?.available || [];
  }

  /**
   * Check if action is available in current state
   */
  isActionAvailable(actionName: string): boolean {
    return this.getAvailableActions().includes(actionName);
  }

  /**
   * Get action definition
   */
  getActionDefinition(actionName: string) {
    return this.manifest.actions[actionName];
  }

  /**
   * Handle event and transition state
   */
  async handleEvent(eventName: string, data?: any): Promise<TransitionResult> {
    this.log("Handling event", { event: eventName, data });

    // Find valid transitions
    const validTransitions = this.manifest.transitions.filter(
      (t) => (t.from === this.currentState || t.from === "*") && t.event === eventName
    );

    if (validTransitions.length === 0) {
      this.log("No valid transitions found", {
        event: eventName,
        currentState: this.currentState,
      });

      return {
        success: false,
        from: this.currentState,
        to: this.currentState,
        event: eventName,
        timestamp: new Date(),
        metadata: { error: "No valid transition found" },
      };
    }

    // Find first matching transition with satisfied condition
    for (const transition of validTransitions) {
      if (transition.condition) {
        const conditionMet = await this.checkCondition(transition.condition, data);

        if (!conditionMet) {
          this.log("Condition not met", {
            transition,
            condition: transition.condition,
          });
          continue;
        }
      }

      // Perform transition
      return await this.performTransition(transition, eventName, data);
    }

    // No transition with satisfied conditions
    this.log("No transitions with satisfied conditions", {
      event: eventName,
      validTransitions: validTransitions.length,
    });

    return {
      success: false,
      from: this.currentState,
      to: this.currentState,
      event: eventName,
      timestamp: new Date(),
      metadata: { error: "Conditions not met" },
    };
  }

  /**
   * Perform state transition
   */
  private async performTransition(
    transition: TransitionRule,
    eventName: string,
    data?: any
  ): Promise<TransitionResult> {
    const from = this.currentState;
    const to = transition.to;

    this.log("Performing transition", { from, to, event: eventName });

    // Update state
    this.previousState = this.currentState;
    this.currentState = to;

    // Add to history
    const historyEntry: HistoryEntry = {
      state: to,
      timestamp: new Date(),
      event: eventName,
      from,
      metadata: data,
    };
    this.stateHistory.push(historyEntry);

    // Create result
    const result: TransitionResult = {
      success: true,
      from,
      to,
      event: eventName,
      timestamp: historyEntry.timestamp,
    };

    // Emit state change event
    await this.emitStateChange({
      from,
      to,
      event: eventName,
      data,
      timestamp: historyEntry.timestamp,
    });

    return result;
  }

  /**
   * Check if condition is satisfied
   */
  private async checkCondition(condition: Condition, data?: any): Promise<boolean> {
    const checker = this.conditionCheckers.get(condition.type);

    if (!checker) {
      this.log(`Unknown condition type: ${condition.type}`, { condition });
      // By default, unknown conditions pass (fail-open)
      return true;
    }

    try {
      const result = await checker(condition, data, this.context);
      this.log("Condition checked", { condition, result });
      return result;
    } catch (error) {
      this.log("Condition check error", { condition, error });
      return false;
    }
  }

  /**
   * Subscribe to state changes
   */
  on(event: "stateChanged", listener: StateChangeListener): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(listener);
  }

  /**
   * Unsubscribe from state changes
   */
  off(event: "stateChanged", listener: StateChangeListener): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Emit state change event to listeners
   */
  private async emitStateChange(change: {
    from: string;
    to: string;
    event: string;
    data?: any;
    timestamp: Date;
  }): Promise<void> {
    const listeners = this.eventListeners.get("stateChanged");
    if (listeners) {
      for (const listener of listeners) {
        try {
          await listener(change);
        } catch (error) {
          this.log("Listener error", { error });
        }
      }
    }
  }

  /**
   * Get state history
   */
  getHistory(): HistoryEntry[] {
    return [...this.stateHistory];
  }

  /**
   * Reset to initial state
   */
  reset(): void {
    this.log("Resetting state machine");

    const initialState = this.manifest.initial;
    this.previousState = this.currentState;
    this.currentState = initialState;

    this.stateHistory = [
      {
        state: this.currentState,
        timestamp: new Date(),
        metadata: { reset: true },
      },
    ];

    this.emitStateChange({
      from: this.previousState,
      to: this.currentState,
      event: "reset",
      timestamp: new Date(),
    });
  }

  /**
   * Export state for persistence
   */
  export(): StateSnapshot {
    return {
      currentState: this.currentState,
      previousState: this.previousState,
      history: this.getHistory(),
      metadata: {
        exportedAt: new Date().toISOString(),
        protocol: this.manifest.protocol.name,
      },
    };
  }

  /**
   * Import state from persistence
   */
  import(snapshot: StateSnapshot): void {
    this.log("Importing state snapshot", { snapshot });

    this.currentState = snapshot.currentState;
    this.previousState = snapshot.previousState;
    this.stateHistory = snapshot.history.map((entry) => ({
      ...entry,
      timestamp: new Date(entry.timestamp),
    }));

    this.emitStateChange({
      from: this.previousState || this.manifest.initial,
      to: this.currentState,
      event: "import",
      timestamp: new Date(),
    });
  }

  /**
   * Add custom condition checker
   */
  addConditionChecker(type: string, checker: ConditionChecker): void {
    this.conditionCheckers.set(type, checker);
    this.log("Added custom condition checker", { type });
  }

  /**
   * Update context data
   */
  updateContext(context: any): void {
    this.context = { ...this.context, ...context };
  }

  /**
   * Get manifest
   */
  getManifest(): BAWPManifest {
    return this.manifest;
  }

  /**
   * Validate current state
   */
  isValidState(): boolean {
    return this.currentState in this.manifest.states;
  }

  /**
   * Get available transitions from current state
   */
  getAvailableTransitions(): TransitionRule[] {
    return this.manifest.transitions.filter(
      (t) => t.from === this.currentState || t.from === "*"
    );
  }

  /**
   * Debug logging
   */
  private log(message: string, data?: any): void {
    if (this.debug) {
      console.log(`[BAWPStateMachine] ${message}`, data || "");
    }
  }
}

/**
 * Create a state machine instance
 */
export function createStateMachine(config: StateMachineConfig): BAWPStateMachine {
  return new BAWPStateMachine(config);
}

/**
 * Load manifest from JSON
 */
export function loadManifestFromJSON(json: string): BAWPManifest {
  return JSON.parse(json) as BAWPManifest;
}

/**
 * Validate manifest structure (basic validation)
 */
export function validateManifest(manifest: BAWPManifest): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!manifest.version) {
    errors.push("Missing version");
  }

  if (!manifest.protocol || !manifest.protocol.name) {
    errors.push("Missing protocol name");
  }

  if (!manifest.initial) {
    errors.push("Missing initial state");
  }

  if (!manifest.states || Object.keys(manifest.states).length === 0) {
    errors.push("No states defined");
  }

  if (manifest.initial && !manifest.states[manifest.initial]) {
    errors.push(`Initial state "${manifest.initial}" not found in states`);
  }

  if (!manifest.transitions || manifest.transitions.length === 0) {
    errors.push("No transitions defined");
  }

  // Validate transitions reference valid states
  manifest.transitions?.forEach((transition, index) => {
    if (transition.from !== "*" && !manifest.states[transition.from]) {
      errors.push(`Transition ${index}: Invalid from state "${transition.from}"`);
    }
    if (!manifest.states[transition.to]) {
      errors.push(`Transition ${index}: Invalid to state "${transition.to}"`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}
