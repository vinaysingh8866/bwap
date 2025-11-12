/**
 * BAWP (Blockchain Agent Workflow Protocol) Type Definitions
 *
 * This module provides type-safe definitions for the BAWP protocol.
 * These types are framework-agnostic and can be used in any TypeScript project.
 *
 * @see https://github.com/vinaysingh8866/bawp-draft
 */

import type { z } from "zod";

/**
 * BAWP Manifest - Top-level configuration
 */
export interface BAWPManifest {
  /** BAWP specification version */
  version: string;

  /** Protocol metadata */
  protocol: ProtocolMetadata;

  /** Supported blockchain chains */
  chains: Record<string, ChainConfig>;

  /** Initial state name */
  initial: string;

  /** State definitions */
  states: Record<string, StateDefinition>;

  /** State transition rules */
  transitions: TransitionRule[];

  /** Available actions */
  actions: Record<string, ActionDefinition>;

  /** JSON Schema definitions for inputs/outputs */
  schemas: Record<string, JSONSchema>;

  /** Optional ABI definitions */
  abis?: Record<string, ABIDefinition>;

  /** Protocol-wide policies */
  policies?: Policies;
}

/**
 * Protocol metadata
 */
export interface ProtocolMetadata {
  name: string;
  description: string;
  website?: string;
  documentation?: string;
  version?: string;
}

/**
 * Chain configuration
 */
export interface ChainConfig {
  name: string;
  chainId: string;
  rpc: string[];
  explorer?: string;
  nativeToken?: {
    symbol: string;
    decimals: number;
  };
  contracts?: Record<string, ContractConfig>;
}

/**
 * Contract configuration
 */
export interface ContractConfig {
  address: string;
  abi: ABIReference | ABIDefinition;
}

/**
 * ABI reference (JSON pointer)
 */
export interface ABIReference {
  $ref: string;
}

/**
 * ABI definition
 */
export interface ABIDefinition {
  type: "abi";
  source?: string;
  functions?: string[];
  abi?: any; // Raw ABI JSON
}

/**
 * State definition
 */
export interface StateDefinition {
  description: string;
  available: string[]; // Available action names
  requiredChain?: string;
  ui?: UIConfig;
  metadata?: Record<string, any>;
}

/**
 * UI configuration for state visualization
 */
export interface UIConfig {
  indicator?: string;
  color?: string;
  icon?: string;
  showSpinner?: boolean;
}

/**
 * Transition rule
 */
export interface TransitionRule {
  from: string; // Source state (or '*' for any)
  event: string; // Event name
  to: string; // Destination state
  condition?: Condition;
  metadata?: Record<string, any>;
}

/**
 * Condition for state transition
 */
export interface Condition {
  type: string;
  [key: string]: any;
}

/**
 * Action definition
 */
export interface ActionDefinition {
  type: ActionType;
  description: string;
  contract?: string;
  function?: string;
  expects?: SchemaReference | JSONSchema;
  produces?: SchemaReference | JSONSchema;
  transaction?: TransactionConfig;
  preconditions?: Precondition[];
  simulation?: SimulationConfig;
  emits?: EventEmits;
  events?: EventDefinition[];
  requires?: Record<string, any>;
}

/**
 * Action types
 */
export type ActionType =
  | "transaction"
  | "view"
  | "wallet_connect"
  | "wallet_disconnect"
  | "wallet_switch_chain"
  | "sign_message"
  | "sign_typed_data";

/**
 * Schema reference (JSON pointer)
 */
export interface SchemaReference {
  $ref: string;
}

/**
 * JSON Schema (simplified)
 */
export interface JSONSchema {
  $schema?: string;
  type?: string;
  properties?: Record<string, any>;
  required?: string[];
  items?: any;
  enum?: any[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
  description?: string;
  [key: string]: any;
}

/**
 * Transaction configuration
 */
export interface TransactionConfig {
  encoding?: string; // Function signature
  value?: string; // ETH value to send
  gasEstimate?: GasEstimate;
}

/**
 * Gas estimation configuration
 */
export interface GasEstimate {
  method: string;
  multiplier?: number;
  fallback?: string;
}

/**
 * Precondition check
 */
export interface Precondition {
  type: string;
  [key: string]: any;
}

/**
 * Simulation configuration
 */
export interface SimulationConfig {
  enabled: boolean;
  method?: string;
  provider?: string;
}

/**
 * Event emissions
 */
export interface EventEmits {
  onSuccess: string;
  onError: string;
}

/**
 * Event definition (on-chain events to monitor)
 */
export interface EventDefinition {
  name: string;
  signature?: string;
  topics?: Record<string, string>;
  confirmation: string;
  requiredConfirmations?: number;
}

/**
 * Protocol policies
 */
export interface Policies {
  gasPrice?: GasPricePolicy;
  confirmations?: ConfirmationPolicy;
  simulation?: SimulationConfig;
  rateLimit?: RateLimitPolicy;
}

/**
 * Gas price policy
 */
export interface GasPricePolicy {
  strategy: "dynamic" | "fixed" | "aggressive";
  maxPriorityFeePerGas?: string;
  maxFeePerGas?: string;
  tip?: string;
}

/**
 * Confirmation policy
 */
export interface ConfirmationPolicy {
  minimum: number;
  recommended: number;
}

/**
 * Rate limit policy
 */
export interface RateLimitPolicy {
  requestsPerMinute?: number;
  burstSize?: number;
}

/**
 * State machine event
 */
export interface BAWPEvent<T = any> {
  name: string;
  data?: T;
  timestamp?: Date;
  metadata?: Record<string, any>;
}

/**
 * State transition result
 */
export interface TransitionResult {
  success: boolean;
  from: string;
  to: string;
  event: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

/**
 * State machine snapshot (for persistence)
 */
export interface StateSnapshot {
  currentState: string;
  previousState?: string;
  history: HistoryEntry[];
  metadata?: Record<string, any>;
}

/**
 * History entry
 */
export interface HistoryEntry {
  state: string;
  timestamp: Date;
  event?: string;
  from?: string;
  metadata?: Record<string, any>;
}

/**
 * State change listener callback
 */
export type StateChangeListener = (change: StateChange) => void | Promise<void>;

/**
 * State change event
 */
export interface StateChange {
  from: string;
  to: string;
  event: string;
  data?: any;
  timestamp: Date;
}

/**
 * Condition checker function
 */
export type ConditionChecker = (
  condition: Condition,
  data?: any,
  context?: any
) => boolean | Promise<boolean>;

/**
 * State machine configuration
 */
export interface StateMachineConfig {
  /** BAWP manifest */
  manifest: BAWPManifest;

  /** Initial state override */
  initialState?: string;

  /** Custom condition checkers */
  conditionCheckers?: Record<string, ConditionChecker>;

  /** Enable debug logging */
  debug?: boolean;

  /** Context data available to condition checkers */
  context?: any;
}

/**
 * State machine interface
 */
export interface IStateMachine {
  /** Get current state */
  getState(): string;

  /** Get state definition */
  getStateDefinition(stateName?: string): StateDefinition | undefined;

  /** Get available actions */
  getAvailableActions(): string[];

  /** Check if action is available */
  isActionAvailable(actionName: string): boolean;

  /** Handle event and transition state */
  handleEvent(eventName: string, data?: any): Promise<TransitionResult>;

  /** Subscribe to state changes */
  on(event: "stateChanged", listener: StateChangeListener): void;

  /** Unsubscribe from state changes */
  off(event: "stateChanged", listener: StateChangeListener): void;

  /** Get state history */
  getHistory(): HistoryEntry[];

  /** Reset to initial state */
  reset(): void;

  /** Export state snapshot */
  export(): StateSnapshot;

  /** Import state snapshot */
  import(snapshot: StateSnapshot): void;
}
