/**
 * Check Balance AI Tool (using Dedot)
 *
 * Allows users to check balance through natural language using dedot client
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import { queryBalance, formatBalance } from "@/lib/polkadot/dedot-client";
import { db } from "@/lib/db";
import { polkadotWallet } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import type { PolkadotChain } from "@/lib/polkadot/types";

export const checkBalanceDedot = ({ session }: { session: Session | null }) =>
  tool({
    description:
      "Check token balance on Paseo Asset Hub testnet for the connected wallet. Use this when user asks about their balance, how much they have, or wants to check funds.",
    inputSchema: z.object({
      address: z
        .string()
        .regex(/^[1-9A-HJ-NP-Za-km-z]{47,48}$/)
        .nullable()
        .optional()
        .describe("Polkadot address to check. Do NOT provide this parameter if the user wants to check their own wallet balance - leave it empty to use connected wallet."),
      chain: z
        .literal("paseo-asset-hub")
        .default("paseo-asset-hub")
        .describe("Chain to check balance on (Paseo Asset Hub testnet)"),
    }),
    execute: async ({ address, chain }) => {
      console.log('[checkBalanceDedot] Tool called with:', { address: address || 'none (will use connected wallet)', chain });

      if (!session?.user) {
        return {
          error: "User must be authenticated to check balance",
          requiresAuth: true,
        };
      }

      try {
        // Get address to query
        let addressToCheck = address;

        if (!addressToCheck) {
          // Get user's connected wallet for this chain
          console.log('[checkBalanceDedot] Looking for connected wallet:', { userId: session.user.id, chain });

          const wallet = await db.query.polkadotWallet.findFirst({
            where: and(
              eq(polkadotWallet.userId, session.user.id!),
              eq(polkadotWallet.chain, chain),
              eq(polkadotWallet.isActive, true)
            ),
          });

          console.log('[checkBalanceDedot] Found wallet:', wallet);

          if (!wallet) {
            console.error('[checkBalanceDedot] No active wallet found for chain:', chain);
            return {
              error: `No wallet connected for ${chain}. Please connect your wallet first.`,
              requiresWalletConnection: true,
              chain,
            };
          }

          addressToCheck = wallet.address;
          console.log('[checkBalanceDedot] Using connected wallet address:', addressToCheck);
        }

        // Query balance using the same API the UI uses
        const response = await fetch(`${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/api/polkadot/balance`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Cookie': `next-auth.session-token=${session?.user?.id}`, // Pass session
          },
          body: JSON.stringify({
            address: addressToCheck,
            chain,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Failed to fetch balance');
        }

        const balanceData = await response.json();

        console.log('[checkBalanceDedot] Balance retrieved:', balanceData);

        const balance = {
          free: balanceData.balances.free,
          reserved: balanceData.balances.reserved,
          frozen: balanceData.balances.frozen,
          total: balanceData.balances.total,
          transferable: balanceData.balances.transferable,
          decimals: balanceData.decimals,
          symbol: balanceData.symbol,
        };

        // Format balances for display
        const formatted = {
          free: formatBalance(balance.free, balance.decimals, balance.symbol),
          reserved: formatBalance(balance.reserved, balance.decimals, balance.symbol),
          frozen: formatBalance(balance.frozen, balance.decimals, balance.symbol),
          total: formatBalance(balance.total, balance.decimals, balance.symbol),
          transferable: formatBalance(balance.transferable, balance.decimals, balance.symbol),
        };

        console.log('[checkBalanceDedot] Success:', formatted);

        return {
          success: true,
          address: addressToCheck,
          chain,
          balances: {
            free: balance.free,
            reserved: balance.reserved,
            frozen: balance.frozen,
            total: balance.total,
            transferable: balance.transferable,
          },
          formatted,
          symbol: balance.symbol,
          decimals: balance.decimals,
        };
      } catch (error: any) {
        console.error('[checkBalanceDedot] Error:', error);
        return {
          error: error?.message || "Failed to check balance",
          chain,
        };
      }
    },
  });
