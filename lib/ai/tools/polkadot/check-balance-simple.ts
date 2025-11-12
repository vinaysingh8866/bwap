/**
 * Check Balance AI Tool (Simple Version)
 *
 * Directs user to the balance panel since server-side queries have network issues
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import { db } from "@/lib/db";
import { polkadotWallet } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const checkBalanceSimple = ({ session }: { session: Session | null }) =>
  tool({
    description:
      "Check token balance on Paseo Asset Hub testnet. The balance is shown in real-time in the wallet panel. Use this when user asks about their balance.",
    inputSchema: z.object({
      chain: z
        .literal("paseo-asset-hub")
        .default("paseo-asset-hub")
        .describe("Chain to check balance on (Paseo Asset Hub testnet)"),
    }),
    execute: async ({ chain }) => {
      if (!session?.user) {
        return {
          error: "User must be authenticated to check balance",
          requiresAuth: true,
        };
      }

      try {
        // Check if wallet is connected
        const wallet = await db.query.polkadotWallet.findFirst({
          where: and(
            eq(polkadotWallet.userId, session.user.id!),
            eq(polkadotWallet.chain, chain),
            eq(polkadotWallet.isActive, true)
          ),
        });

        if (!wallet) {
          return {
            error: `No wallet connected for ${chain}. Please connect your wallet first.`,
            requiresWalletConnection: true,
            chain,
          };
        }

        // Return success with instruction to check panel
        return {
          success: true,
          message:
            "Your balance is displayed in real-time in the wallet panel on the right side of the screen. Click the wallet icon to open the panel and view your current balance, including transferable, free, reserved, and frozen amounts.",
          address: wallet.address,
          chain,
          walletPanelAvailable: true,
        };
      } catch (error: any) {
        console.error('[checkBalanceSimple] Error:', error);
        return {
          error: error?.message || "Failed to check wallet status",
          chain,
        };
      }
    },
  });
