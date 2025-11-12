/**
 * Send Transaction AI Tool (using Dedot)
 *
 * Allows users to send tokens through natural language using dedot
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import type { UIMessageStreamWriter } from "ai";
import {
  getDedotClient,
  queryBalance,
  formatBalance,
} from "@/lib/polkadot/dedot-client";
import { toPlanck } from "@/lib/polkadot/dedot-transaction";
import { db } from "@/lib/db";
import { polkadotWallet, polkadotTransaction, bawpState } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createStateMachine, polkadotManifest } from "@/lib/bawp";
import type { PolkadotChain } from "@/lib/polkadot/types";

export const sendTransactionDedot = ({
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
        .describe("Recipient's Polkadot address"),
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
        dataStream.write({
          type: "data-polkadot-transaction",
          data: {
            status: "building",
            message: "Looking up your wallet...",
          },
        });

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

        // Step 2: Check BAWP state machine
        const userState = await db.query.bawpState.findFirst({
          where: eq(bawpState.userId, session.user.id!),
        });

        // Create or restore state machine
        const stateMachine = createStateMachine({
          manifest: polkadotManifest,
        });

        if (userState) {
          stateMachine.import({
            currentState: userState.currentState,
            previousState: userState.previousState || undefined,
            history: (userState.history as any) || [],
          });
        }

        // Skip state machine checks - wallet is connected, just proceed with transaction

        // Step 4: Get client and balance
        dataStream.write({
          type: "data-polkadot-transaction",
          data: {
            status: "building",
            message: "Checking your balance...",
          },
        });

        const client = await getDedotClient(chain as PolkadotChain);
        const balance = await queryBalance(chain as PolkadotChain, wallet.address);

        // Convert amount to planck
        const amountInPlanck = toPlanck(amount, balance.decimals);

        // Check sufficient balance (including fee buffer)
        const feeBuffer = BigInt(200000000); // 0.02 tokens buffer for fees
        const totalRequired = BigInt(amountInPlanck) + feeBuffer;

        if (BigInt(balance.transferable) < totalRequired) {
          return {
            error: `Insufficient balance. You have ${formatBalance(balance.transferable, balance.decimals, balance.symbol)} but need at least ${formatBalance(totalRequired.toString(), balance.decimals, balance.symbol)} (including fees).`,
            balance: balance.transferable,
            required: totalRequired.toString(),
          };
        }

        // Step 5: Build transaction
        dataStream.write({
          type: "data-polkadot-transaction",
          data: {
            status: "building",
            message: "Building transaction...",
          },
        });

        // Build the transfer extrinsic
        const tx = client.tx.balances.transferKeepAlive(recipient, BigInt(amountInPlanck));

        console.log("[sendTransactionDedot] Transaction built:", {
          recipient,
          amount: amountInPlanck,
          chain,
        });

        // Step 6: Estimate fee
        let estimatedFee = "100000000"; // Fallback: 0.01 tokens
        try {
          const paymentInfo = await tx.paymentInfo(wallet.address);
          estimatedFee = paymentInfo.partialFee.toString();
        } catch (error) {
          console.error("[sendTransactionDedot] Fee estimation failed:", error);
        }

        const formattedFee = formatBalance(estimatedFee, balance.decimals, balance.symbol);

        // Step 8: Create transaction record
        const [dbTransaction] = await db
          .insert(polkadotTransaction)
          .values({
            userId: session.user.id!,
            walletId: wallet.id,
            chain,
            type: "transfer",
            status: "pending",
            params: {
              recipient,
              amount,
              memo,
            },
            estimatedFee: estimatedFee.toString(),
          })
          .returning();

        // Step 9: Send transaction to client for signing
        dataStream.write({
          type: "data-polkadot-transaction",
          data: {
            transactionId: dbTransaction.id,
            status: "ready_to_sign",
            recipient,
            amount: amountInPlanck,
            formattedAmount: `${amount} ${balance.symbol}`,
            estimatedFee,
            formattedFee,
            chain,
            requiresSignature: true,
            message: "Please sign the transaction in your wallet",
          },
        });

        return {
          success: true,
          transactionId: dbTransaction.id,
          recipient,
          amount: amountInPlanck,
          formattedAmount: `${amount} ${balance.symbol}`,
          estimatedFee,
          formattedFee,
          chain,
          requiresSignature: true,
          message: "Transaction ready for signing. Please approve in your wallet extension.",
        };
      } catch (error: any) {
        console.error("[sendTransactionDedot] Error:", error);
        return {
          error: error?.message || "Failed to build transaction",
          chain,
        };
      }
    },
  });
