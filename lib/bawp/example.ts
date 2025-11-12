/**
 * BAWP State Machine - Example Usage
 *
 * This file demonstrates how to use the modular BAWP state machine.
 * You can run this file directly or use it as a reference for integration.
 *
 * @example
 * ```bash
 * npx tsx lib/bawp/example.ts
 * ```
 */

import {
  createStateMachine,
  polkadotManifest,
  validateManifest,
  type StateChange,
} from "./index";

async function main() {
  console.log("🚀 BAWP State Machine Example\n");

  // ============================================================================
  // Step 1: Validate the manifest
  // ============================================================================
  console.log("📋 Step 1: Validating BAWP manifest...");
  const validation = validateManifest(polkadotManifest);

  if (!validation.valid) {
    console.error("❌ Manifest validation failed:");
    validation.errors.forEach((error) => console.error(`  - ${error}`));
    return;
  }

  console.log("✅ Manifest is valid!\n");

  // ============================================================================
  // Step 2: Create state machine instance
  // ============================================================================
  console.log("🔧 Step 2: Creating state machine...");

  const stateMachine = createStateMachine({
    manifest: polkadotManifest,
    debug: true, // Enable debug logging
    context: {
      // Optional context data available to condition checkers
      network: "polkadot",
    },
  });

  console.log(`📊 Initial state: ${stateMachine.getState()}`);
  console.log(
    `📌 Available actions: ${stateMachine.getAvailableActions().join(", ")}\n`
  );

  // ============================================================================
  // Step 3: Subscribe to state changes
  // ============================================================================
  console.log("👂 Step 3: Setting up state change listener...");

  stateMachine.on("stateChanged", (change: StateChange) => {
    console.log("\n🔄 STATE CHANGED:");
    console.log(`   From: ${change.from}`);
    console.log(`   To: ${change.to}`);
    console.log(`   Event: ${change.event}`);
    console.log(`   Timestamp: ${change.timestamp.toISOString()}`);
    if (change.data) {
      console.log(`   Data:`, change.data);
    }
  });

  console.log("✅ Listener registered\n");

  // ============================================================================
  // Step 4: Simulate wallet connection
  // ============================================================================
  console.log("💰 Step 4: Simulating wallet connection...");

  const walletData = {
    address: "15oF4uMJgcaZT7Z7oB8m8KvVJrHHqwKnAcMQvG2nPPiK5JhM",
    balance: 5000000000000n, // 500 DOT (in Planck)
  };

  const connectResult = await stateMachine.handleEvent(
    "wallet_connected",
    walletData
  );

  if (connectResult.success) {
    console.log("✅ Wallet connected successfully!");
    console.log(`   New state: ${stateMachine.getState()}`);
    console.log(
      `   Available actions: ${stateMachine.getAvailableActions().join(", ")}`
    );
  } else {
    console.log("❌ Wallet connection failed:", connectResult.metadata);
  }

  console.log("\n");

  // ============================================================================
  // Step 5: Check if action is available
  // ============================================================================
  console.log("🔍 Step 5: Checking action availability...");

  const canSend = stateMachine.isActionAvailable("send_transaction");
  console.log(`   Can send transaction? ${canSend ? "✅ Yes" : "❌ No"}`);

  const canConnect = stateMachine.isActionAvailable("connect_wallet");
  console.log(`   Can connect wallet? ${canConnect ? "✅ Yes" : "❌ No"}`);

  console.log("\n");

  // ============================================================================
  // Step 6: Simulate transaction submission
  // ============================================================================
  console.log("💸 Step 6: Simulating transaction submission...");

  const txResult = await stateMachine.handleEvent("transaction_submitted", {
    txHash: "0x1234567890abcdef",
    recipient: "13UVJyLnbVp9RBZYFwFGyDvVd1y27Tt8tkntv6Q7JVPhFsTB",
    amount: "10000000000", // 1 DOT
  });

  if (txResult.success) {
    console.log("✅ Transaction submitted!");
    console.log(`   Current state: ${stateMachine.getState()}`);
  }

  console.log("\n");

  // ============================================================================
  // Step 7: Simulate transaction finalization
  // ============================================================================
  console.log("⏳ Step 7: Simulating transaction finalization...");

  // Wait a bit to simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const finalizeResult = await stateMachine.handleEvent(
    "transaction_finalized",
    {
      txHash: "0x1234567890abcdef",
      blockNumber: 12345678,
    }
  );

  if (finalizeResult.success) {
    console.log("✅ Transaction finalized!");
    console.log(`   Current state: ${stateMachine.getState()}`);
  }

  console.log("\n");

  // ============================================================================
  // Step 8: View state history
  // ============================================================================
  console.log("📜 Step 8: Viewing state history...");

  const history = stateMachine.getHistory();
  console.log(`   Total transitions: ${history.length}`);
  history.forEach((entry, index) => {
    console.log(`   ${index + 1}. ${entry.state}${entry.event ? ` (via ${entry.event})` : ""} at ${entry.timestamp.toLocaleTimeString()}`);
  });

  console.log("\n");

  // ============================================================================
  // Step 9: Export state snapshot
  // ============================================================================
  console.log("💾 Step 9: Exporting state snapshot...");

  const snapshot = stateMachine.export();
  console.log("   Snapshot created:");
  console.log(`   - Current state: ${snapshot.currentState}`);
  console.log(`   - Previous state: ${snapshot.previousState}`);
  console.log(`   - History entries: ${snapshot.history.length}`);

  console.log("\n");

  // ============================================================================
  // Step 10: Test error handling
  // ============================================================================
  console.log("🚨 Step 10: Testing error handling...");

  const errorResult = await stateMachine.handleEvent("error_occurred", {
    error: "Insufficient funds",
  });

  if (errorResult.success) {
    console.log("✅ Transitioned to error state");
    console.log(`   Current state: ${stateMachine.getState()}`);
  }

  console.log("\n");

  // ============================================================================
  // Step 11: Resolve error
  // ============================================================================
  console.log("🔧 Step 11: Resolving error...");

  const resolveResult = await stateMachine.handleEvent("error_resolved");

  if (resolveResult.success) {
    console.log("✅ Error resolved!");
    console.log(`   Current state: ${stateMachine.getState()}`);
  }

  console.log("\n");

  // ============================================================================
  // Step 12: Reset state machine
  // ============================================================================
  console.log("🔄 Step 12: Resetting state machine...");

  stateMachine.reset();
  console.log(`   Current state: ${stateMachine.getState()}`);
  console.log(
    `   Available actions: ${stateMachine.getAvailableActions().join(", ")}`
  );

  console.log("\n");

  // ============================================================================
  // Step 13: Custom condition checker
  // ============================================================================
  console.log("⚙️  Step 13: Adding custom condition checker...");

  stateMachine.addConditionChecker("custom_balance_check", async (condition, data) => {
    const balance = data?.balance ?? 0n;
    const minimum = BigInt(condition.minimum ?? 0);
    console.log(`   Checking if ${balance} >= ${minimum}`);
    return balance >= minimum;
  });

  console.log("✅ Custom condition checker added\n");

  // ============================================================================
  // Final summary
  // ============================================================================
  console.log("📊 Final Summary:");
  console.log(`   Current state: ${stateMachine.getState()}`);
  console.log(`   Total transitions: ${stateMachine.getHistory().length}`);
  console.log(`   Manifest protocol: ${polkadotManifest.protocol.name}`);
  console.log(`   Supported chains: ${Object.keys(polkadotManifest.chains).join(", ")}`);
  console.log(`   Total states: ${Object.keys(polkadotManifest.states).length}`);
  console.log(`   Total actions: ${Object.keys(polkadotManifest.actions).length}`);

  console.log("\n✨ Example completed successfully!\n");
}

// Run the example
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { main as runExample };
