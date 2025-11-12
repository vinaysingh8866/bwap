/**
 * Check Balance AI Tool
 *
 * Allows users to check DOT/KSM balance through natural language
 */

import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import { getPolkadotClient, fromPlanck } from "@/lib/polkadot/index.server";
import { db } from "@/lib/db";
import { polkadotWallet } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const checkBalance = ({ session }: { session: Session | null }) =>
  tool({
    description:
      "Check token balance on Paseo Asset Hub testnet for the connected wallet. Use this when user asks about their balance, how much they have, or wants to check funds. Note: The balance is displayed in real-time in the wallet panel on the right side of the screen.",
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
      console.log('[checkBalance] Tool called with:', { address: address || 'none (will use connected wallet)', chain });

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
          console.log('[checkBalance] Looking for connected wallet:', { userId: session.user.id, chain });

          const wallet = await db.query.polkadotWallet.findFirst({
            where: and(
              eq(polkadotWallet.userId, session.user.id!),
              eq(polkadotWallet.chain, chain),
              eq(polkadotWallet.isActive, true)
            ),
          });

          console.log('[checkBalance] Found wallet:', wallet);

          if (!wallet) {
            console.error('[checkBalance] No active wallet found for chain:', chain);
            return {
              error: `No wallet connected for ${chain}. Please connect your wallet first.`,
              requiresWalletConnection: true,
              chain,
            };
          }

          addressToCheck = wallet.address;
          console.log('[checkBalance] Using connected wallet address:', addressToCheck);
        }

        // Connect to Polkadot
        const client = await getPolkadotClient(chain);

        // Get the chain's SS58 prefix and re-encode the address
        const chainProperties = await client.api.rpc.system.properties();
        const ss58FormatOption = chainProperties.ss58Format.unwrapOr(42);
        const ss58Format = typeof ss58FormatOption === 'number'
          ? ss58FormatOption
          : ss58FormatOption.toNumber();

        console.log('[checkBalance] Chain SS58 format:', ss58Format);
        console.log('[checkBalance] Original address:', addressToCheck);

        // Re-encode address for this specific chain
        const { decodeAddress, encodeAddress } = await import('@polkadot/util-crypto');
        const publicKey = decodeAddress(addressToCheck);
        const chainSpecificAddress = encodeAddress(publicKey, ss58Format);

        console.log('[checkBalance] Chain-specific address:', chainSpecificAddress);

        // Use the chain-specific address for queries
        addressToCheck = chainSpecificAddress;

        // For Asset Hub, we need to check if there's a native asset
        // Asset Hub parachains typically have asset ID 1 or use the relay chain token
        let free = 0n;
        let reserved = 0n;
        let frozen = 0n;
        let decimals = 10;
        let symbol = "PAS";

        // First try to get native balance from system.account
        const accountInfo = await client.api.query.system.account(addressToCheck);
        const account = accountInfo as any;

        console.log('[checkBalance] System account info:', JSON.stringify(account.toHuman(), null, 2));

        const systemFree = BigInt(account.data.free.toString());
        const systemReserved = BigInt(account.data.reserved.toString());
        const systemFrozen = BigInt(account.data.frozen?.toString() || "0");

        console.log('[checkBalance] System balances:', {
          free: systemFree.toString(),
          reserved: systemReserved.toString(),
          frozen: systemFrozen.toString()
        });

        // Check if there's an assets pallet and query asset ID 1 (common for native token on Asset Hub)
        if (client.api.query.assets) {
          try {
            console.log('[checkBalance] Checking assets pallet for asset ID 1...');
            const assetBalance = await client.api.query.assets.account(1, addressToCheck);

            if ((assetBalance as any).isSome) {
              const balance = (assetBalance as any).unwrap() as any;
              console.log('[checkBalance] Asset balance found:', JSON.stringify(balance.toHuman(), null, 2));

              free = BigInt(balance.balance.toString());
              frozen = BigInt(balance.frozen?.toString() || balance.isFrozen?.toString() || "0");

              // Get asset metadata
              const assetMetadata = await client.api.query.assets.metadata(1);
              const metadata = assetMetadata as any;
              symbol = metadata.symbol.toHuman() || "PAS";
              decimals = metadata.decimals.toNumber?.() || parseInt(metadata.decimals.toString()) || 10;

              console.log('[checkBalance] Asset metadata:', { symbol, decimals });
            } else {
              console.log('[checkBalance] No asset balance found for asset ID 1, using system balance');
              free = systemFree;
              reserved = systemReserved;
              frozen = systemFrozen;
            }
          } catch (error) {
            console.log('[checkBalance] Error querying assets pallet:', error);
            // Fall back to system balance
            free = systemFree;
            reserved = systemReserved;
            frozen = systemFrozen;
          }
        } else {
          console.log('[checkBalance] No assets pallet found, using system balance');
          free = systemFree;
          reserved = systemReserved;
          frozen = systemFrozen;
        }

        const total = free + reserved;
        console.log('[checkBalance] Final balances:', { free: free.toString(), reserved: reserved.toString(), frozen: frozen.toString(), symbol, decimals });

        // Calculate transferable (free - frozen)
        const transferable = free > frozen ? free - frozen : 0n;

        // Format balances for display
        const formatted = {
          free: `${fromPlanck(free, decimals)} ${symbol}`,
          reserved: `${fromPlanck(reserved, decimals)} ${symbol}`,
          frozen: `${fromPlanck(frozen, decimals)} ${symbol}`,
          total: `${fromPlanck(total, decimals)} ${symbol}`,
          transferable: `${fromPlanck(transferable, decimals)} ${symbol}`,
        };

        return {
          success: true,
          address: addressToCheck,
          chain,
          balances: {
            free: free.toString(),
            reserved: reserved.toString(),
            frozen: frozen.toString(),
            total: total.toString(),
            transferable: transferable.toString(),
          },
          formatted,
          symbol,
          decimals,
        };
      } catch (error: any) {
        console.error("[checkBalance] Error:", error);
        return {
          error: `Failed to check balance: ${error.message}`,
        };
      }
    },
  });
