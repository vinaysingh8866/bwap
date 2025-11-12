/**
 * Connect Wallet AI Tool
 *
 * Allows users to connect their Polkadot wallet through natural language
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import type { UIMessageStreamWriter } from "ai";
import { onConnectWallet } from "@/artifacts/polkadot/server";

export const connectWallet = ({
  session,
  dataStream,
}: {
  session: Session | null;
  dataStream: UIMessageStreamWriter<any>;
}) =>
  tool({
    description:
      "Connect user's Polkadot wallet extension (Polkadot.js, Talisman, SubWallet, etc.). Use this when the user wants to connect their wallet, link their account, or start using blockchain features.",
    inputSchema: z.object({
      chain: z
        .literal("paseo-asset-hub")
        .default("paseo-asset-hub")
        .describe("Chain to connect to (Paseo Asset Hub testnet)"),
      preferredWallet: z
        .enum(["polkadot-js", "talisman", "subwallet", "enkrypt"])
        .optional()
        .describe("Preferred wallet extension (optional)"),
    }),
    execute: async ({ chain, preferredWallet }) => {
      if (!session?.user) {
        return {
          error: "User must be authenticated to connect wallet",
          requiresAuth: true,
        };
      }

      // Emit stream event to trigger client-side wallet connection
      await onConnectWallet({
        chain,
        preferredWallet,
        dataStream,
      });

      return {
        success: true,
        message: preferredWallet
          ? `Opening ${preferredWallet} wallet extension for Paseo Asset Hub testnet. Please approve the connection.`
          : `Opening wallet extension for Paseo Asset Hub testnet. Please approve the connection.`,
        chain,
      };
    },
  });
