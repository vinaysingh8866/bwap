/**
 * BAWP (Blockchain Agent Workflow Protocol) Module
 *
 * This module provides a complete, modular implementation of the BAWP protocol.
 * It can be used standalone or integrated into any TypeScript project.
 *
 * @example
 * ```typescript
 * import { createStateMachine, polkadotManifest } from '@/lib/bawp';
 *
 * const stateMachine = createStateMachine({
 *   manifest: polkadotManifest,
 *   debug: true,
 * });
 *
 * stateMachine.on('stateChanged', (change) => {
 *   console.log('State changed:', change);
 * });
 *
 * await stateMachine.handleEvent('wallet_connected', {
 *   address: '15oF4...',
 *   balance: 1000000000000n,
 * });
 * ```
 */

// Export types
export type * from "./types";

// Export state machine
export {
  BAWPStateMachine,
  createStateMachine,
  loadManifestFromJSON,
  validateManifest,
} from "./state-machine";

// Export manifest
export { polkadotManifest, getChainManifest, manifestToJSON } from "./manifest";
