/**
 * Send Transaction AI Tool
 *
 * Allows users to send DOT/KSM through natural language
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import type { UIMessageStreamWriter } from "ai";
import {
  getPolkadotClient,
  buildTransferExtrinsic,
  estimateTransactionFee,
  hasSufficientBalance,
  toPlanck,
  fromPlanck,
  isValidPolkadotAddress,
} from "@/lib/polkadot/index.server";
import { db } from "@/lib/db";
import { polkadotWallet, polkadotTransaction, bawpState } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createStateMachine, polkadotManifest } from "@/lib/bawp";

export const sendTransaction = ({
  session,
  dataStream,
}: {
  session: Session | null;
  dataStream: UIMessageStreamWriter<any>;
}) =>
  tool({
    description:
      "Send tokens to another address on Paseo Asset Hub testnet. Use this when user wants to transfer, send, pay, or move tokens to someone.",
    inputSchema: z.object({
      recipient: z
        .string()
        .regex(/^[1-9A-HJ-NP-Za-km-z]{47,48}$/, "Invalid Polkadot address")
        .optional()
        .describe("Recipient's Polkadot address (optional - user can provide in UI if not specified)"),
      amount: z
        .string()
        .regex(/^[0-9]+(\.[0-9]+)?$/, "Invalid amount format")
        .describe("Amount to send (e.g., '5.5')"),
      memo: z.string().optional().describe("Optional transaction memo or note"),
      chain: z
        .literal("paseo-asset-hub")
        .default("paseo-asset-hub")
        .describe("Chain to send on (Paseo Asset Hub testnet)"),
    }),
    execute: async ({ recipient, amount, memo, chain }) => {
      if (!session?.user) {
        return {
          error: "User must be authenticated to send transactions",
          requiresAuth: true,
        };
      }

      try {
        // Step 1: Get user's wallet
        const wallet = await db.query.polkadotWallet.findFirst({
          where: and(
            eq(polkadotWallet.userId, session.user.id!),
            eq(polkadotWallet.chain, chain),
            eq(polkadotWallet.isActive, true)
          ),
        });

        console.log('[sendTransaction] Wallet lookup:', { userId: session.user.id, chain, wallet });

        if (!wallet) {
          return {
            error: `No wallet connected for ${chain}. Please connect your wallet first.`,
            requiresWalletConnection: true,
            chain,
          };
        }

        // Skip state machine checks - wallet is connected, just proceed with transaction

        // Step 3: Validate recipient if provided
        if (recipient && !isValidPolkadotAddress(recipient)) {
          return {
            error: "Invalid recipient address format",
          };
        }

        // Step 4: Connect to Polkadot
        const client = await getPolkadotClient(chain);

        // Get chain info
        const chainInfo = await client.api.registry.getChainProperties();
        const decimalsArr = chainInfo?.tokenDecimals.toJSON() as number[] | undefined;
        const symbolArr = chainInfo?.tokenSymbol.toJSON() as string[] | undefined;
        const decimals = decimalsArr?.[0] || 10;
        const symbol = symbolArr?.[0] || "DOT";

        let extrinsic = null;
        let feeEstimate = null;

        // Step 5: Build extrinsic only if recipient is provided
        if (recipient) {
          extrinsic = await buildTransferExtrinsic(client, {
            recipient,
            amount,
            memo,
          });

          // Step 6: Estimate fees
          feeEstimate = await estimateTransactionFee(
            client,
            extrinsic,
            wallet.address,
            { multiplier: 1.1 } // 10% safety margin
          );

          // Step 7: Check balance
          const amountInPlanck = toPlanck(amount, decimals);
          const balanceCheck = await hasSufficientBalance(
            client,
            wallet.address,
            amountInPlanck,
            feeEstimate.partialFee
          );

          if (!balanceCheck.sufficient) {
            const shortfallFormatted = fromPlanck(
              balanceCheck.shortfall!,
              decimals
            );

            return {
              error: `Insufficient balance. You need ${shortfallFormatted} ${symbol} more.`,
              balance: fromPlanck(balanceCheck.balance, decimals),
              required: fromPlanck(balanceCheck.required, decimals),
              shortfall: shortfallFormatted,
              symbol,
            };
          }
        }

        // Step 8: Save transaction to database
        const [txRecord] = await db
          .insert(polkadotTransaction)
          .values({
            userId: session.user.id!,
            walletId: wallet.id,
            chain,
            type: "transfer",
            status: "pending",
            params: {
              recipient: recipient || null,
              amount,
              memo,
            },
            estimatedFee: feeEstimate?.partialFee.toString() || null,
          })
          .returning();

        // Return transaction details - will be rendered inline in chat
        return {
          transactionId: txRecord.id,
          extrinsic: extrinsic?.toHex() || null,
          recipient: recipient || null,
          amount,
          amountFormatted: `${amount} ${symbol}`,
          estimatedFee: feeEstimate?.formatted || "To be calculated",
          chain,
        };
      } catch (error: any) {
        console.error("[sendTransaction] Error:", error);

        return {
          error: `Failed to prepare transaction: ${error.message}`,
        };
      }
    },
  });
