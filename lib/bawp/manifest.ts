/**
 * Polkadot BAWP Manifest
 *
 * This file defines the BAWP manifest for Polkadot blockchain operations.
 * It describes the state machine, available actions, and workflow for
 * Polkadot wallet interactions.
 */

import type { BAWPManifest } from "./types";

/**
 * Polkadot BAWP Manifest
 *
 * This manifest can be served at /.well-known/bawp.json for discovery
 */
export const polkadotManifest: BAWPManifest = {
  version: "1.0.0",
  protocol: {
    name: "Polkadot Wallet Agent",
    description: "AI-powered Polkadot wallet operations",
    website: "https://your-app.vercel.app",
    documentation: "https://docs.your-app.com",
  },
  chains: {
    polkadot: {
      name: "Polkadot",
      chainId: "polkadot",
      rpc: [
        "wss://rpc.polkadot.io",
        "wss://polkadot.api.onfinality.io/public-ws",
      ],
      explorer: "https://polkadot.subscan.io",
      nativeToken: {
        symbol: "DOT",
        decimals: 10,
      },
    },
    kusama: {
      name: "Kusama",
      chainId: "kusama",
      rpc: ["wss://kusama-rpc.polkadot.io"],
      explorer: "https://kusama.subscan.io",
      nativeToken: {
        symbol: "KSM",
        decimals: 12,
      },
    },
    westend: {
      name: "Westend Testnet",
      chainId: "westend",
      rpc: ["wss://westend-rpc.polkadot.io"],
      explorer: "https://westend.subscan.io",
      nativeToken: {
        symbol: "WND",
        decimals: 12,
      },
    },
  },
  initial: "Disconnected",
  states: {
    Disconnected: {
      description: "No wallet connected",
      available: ["connect_wallet"],
      ui: {
        indicator: "disconnected",
        color: "gray",
        icon: "wallet-off",
      },
    },
    Connected: {
      description: "Wallet connected, ready for operations",
      available: [
        "disconnect_wallet",
        "check_balance",
        "send_transaction",
        "stake_tokens",
        "check_staking",
        "vote_referendum",
      ],
      ui: {
        indicator: "connected",
        color: "green",
        icon: "wallet",
      },
    },
    TransactionPending: {
      description: "Transaction submitted, awaiting finalization",
      available: ["check_transaction_status"],
      ui: {
        indicator: "pending",
        color: "yellow",
        icon: "loader",
        showSpinner: true,
      },
    },
    Staked: {
      description: "Has active staking positions",
      available: [
        "check_staking",
        "unstake_tokens",
        "claim_rewards",
        "send_transaction",
      ],
      ui: {
        indicator: "staked",
        color: "blue",
        icon: "coins",
      },
    },
    Error: {
      description: "Error state requiring user attention",
      available: ["retry_last_action", "disconnect_wallet"],
      ui: {
        indicator: "error",
        color: "red",
        icon: "alert-circle",
      },
    },
  },
  transitions: [
    {
      from: "Disconnected",
      event: "wallet_connected",
      to: "Connected",
      condition: {
        type: "wallet_check",
        minimumBalance: "0",
      },
    },
    {
      from: "Connected",
      event: "wallet_disconnected",
      to: "Disconnected",
    },
    {
      from: "Connected",
      event: "transaction_submitted",
      to: "TransactionPending",
    },
    {
      from: "TransactionPending",
      event: "transaction_finalized",
      to: "Connected",
    },
    {
      from: "TransactionPending",
      event: "transaction_failed",
      to: "Error",
    },
    {
      from: "Connected",
      event: "staking_confirmed",
      to: "Staked",
    },
    {
      from: "Staked",
      event: "unstaking_confirmed",
      to: "Connected",
    },
    {
      from: "*",
      event: "error_occurred",
      to: "Error",
    },
    {
      from: "Error",
      event: "error_resolved",
      to: "Connected",
    },
  ],
  actions: {
    connect_wallet: {
      type: "wallet_connect",
      description: "Connect Polkadot wallet extension",
      requires: {
        extension: true,
      },
      emits: {
        onSuccess: "wallet_connected",
        onError: "error_occurred",
      },
    },
    disconnect_wallet: {
      type: "wallet_disconnect",
      description: "Disconnect wallet",
      emits: {
        onSuccess: "wallet_disconnected",
        onError: "error_occurred",
      },
    },
    send_transaction: {
      type: "transaction",
      description: "Send DOT to another address",
      expects: {
        $ref: "#/schemas/TransferInput",
      },
      preconditions: [
        {
          type: "balance",
          minimum: "{input.amount + estimatedFees}",
        },
        {
          type: "address_valid",
          address: "{input.recipient}",
        },
      ],
      transaction: {
        encoding: "transfer",
        gasEstimate: {
          method: "paymentInfo",
          multiplier: 1.1,
        },
      },
      emits: {
        onSuccess: "transaction_submitted",
        onError: "error_occurred",
      },
      events: [
        {
          name: "ExtrinsicSuccess",
          confirmation: "transaction_finalized",
          requiredConfirmations: 1,
        },
        {
          name: "ExtrinsicFailed",
          confirmation: "transaction_failed",
        },
      ],
    },
    check_balance: {
      type: "view",
      description: "Check account balance",
      expects: {
        $ref: "#/schemas/BalanceInput",
      },
      produces: {
        $ref: "#/schemas/BalanceOutput",
      },
    },
    stake_tokens: {
      type: "transaction",
      description: "Stake DOT tokens",
      expects: {
        $ref: "#/schemas/StakeInput",
      },
      preconditions: [
        {
          type: "balance",
          minimum: "{input.amount + estimatedFees}",
        },
        {
          type: "minimum_stake",
          minimum: "10000000000",
        },
      ],
      emits: {
        onSuccess: "staking_confirmed",
        onError: "error_occurred",
      },
    },
    unstake_tokens: {
      type: "transaction",
      description: "Unstake DOT tokens",
      expects: {
        $ref: "#/schemas/UnstakeInput",
      },
      emits: {
        onSuccess: "unstaking_confirmed",
        onError: "error_occurred",
      },
    },
    check_staking: {
      type: "view",
      description: "Check staking status",
      produces: {
        $ref: "#/schemas/StakingOutput",
      },
    },
    vote_referendum: {
      type: "transaction",
      description: "Vote on a governance referendum",
      expects: {
        $ref: "#/schemas/VoteInput",
      },
      emits: {
        onSuccess: "transaction_submitted",
        onError: "error_occurred",
      },
    },
  },
  schemas: {
    TransferInput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: ["recipient", "amount"],
      properties: {
        recipient: {
          type: "string",
          pattern: "^[1-9A-HJ-NP-Za-km-z]{47,48}$",
          description: "Polkadot SS58 address",
        },
        amount: {
          type: "string",
          pattern: "^[0-9]+(\\.[0-9]+)?$",
          description: "Amount in DOT (human-readable)",
        },
        memo: {
          type: "string",
          description: "Optional transaction memo",
        },
      },
    },
    BalanceInput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        address: {
          type: "string",
          pattern: "^[1-9A-HJ-NP-Za-km-z]{47,48}$",
          description: "Polkadot address to query",
        },
      },
    },
    BalanceOutput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        free: {
          type: "string",
          description: "Free balance in Planck",
        },
        reserved: {
          type: "string",
          description: "Reserved balance",
        },
        frozen: {
          type: "string",
          description: "Frozen balance",
        },
        total: {
          type: "string",
          description: "Total balance",
        },
      },
    },
    StakeInput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: ["amount", "targets"],
      properties: {
        amount: {
          type: "string",
          description: "Amount to stake in DOT",
        },
        targets: {
          type: "array",
          items: {
            type: "string",
            pattern: "^[1-9A-HJ-NP-Za-km-z]{47,48}$",
          },
          maxItems: 16,
          description: "Validator addresses to nominate",
        },
      },
    },
    UnstakeInput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: ["amount"],
      properties: {
        amount: {
          type: "string",
          description: "Amount to unstake in DOT",
        },
      },
    },
    StakingOutput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        active: {
          type: "string",
          description: "Active staked amount",
        },
        unlocking: {
          type: "array",
          items: {
            type: "object",
            properties: {
              amount: { type: "string" },
              era: { type: "number" },
            },
          },
        },
        nominations: {
          type: "array",
          items: { type: "string" },
        },
        rewards: {
          type: "string",
          description: "Claimable rewards",
        },
      },
    },
    VoteInput: {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: ["referendumIndex", "vote"],
      properties: {
        referendumIndex: {
          type: "number",
          description: "Referendum ID",
        },
        vote: {
          type: "string",
          enum: ["aye", "nay"],
          description: "Vote direction",
        },
        conviction: {
          type: "string",
          enum: [
            "None",
            "Locked1x",
            "Locked2x",
            "Locked3x",
            "Locked4x",
            "Locked5x",
            "Locked6x",
          ],
          description: "Vote conviction level",
        },
        amount: {
          type: "string",
          description: "Amount to lock for vote",
        },
      },
    },
  },
  policies: {
    gasPrice: {
      strategy: "dynamic",
      tip: "0",
    },
    confirmations: {
      minimum: 1,
      recommended: 2,
    },
    simulation: {
      enabled: false,
      method: "dryRun",
    },
  },
};

/**
 * Get manifest for a specific chain
 */
export function getChainManifest(chain: "polkadot" | "kusama" | "westend"): BAWPManifest {
  // Return manifest with only the specified chain
  return {
    ...polkadotManifest,
    chains: {
      [chain]: polkadotManifest.chains[chain],
    },
  };
}

/**
 * Export manifest as JSON string
 */
export function manifestToJSON(manifest: BAWPManifest = polkadotManifest): string {
  return JSON.stringify(manifest, null, 2);
}
