import type { InferUITool, UIMessage } from "ai";
import { z } from "zod";
import type { ArtifactKind, DocumentArtifactKind } from "@/components/artifact";
import type { createDocument } from "./ai/tools/create-document";
import type { getWeather } from "./ai/tools/get-weather";
import type { requestSuggestions } from "./ai/tools/request-suggestions";
import type { updateDocument } from "./ai/tools/update-document";
import type {
  connectWallet,
  checkBalance,
  sendTransaction,
} from "./ai/tools/polkadot";
import type { Suggestion } from "./db/schema";
import type { AppUsage } from "./usage";

export type DataPart = { type: "append-message"; message: string };

export const messageMetadataSchema = z.object({
  createdAt: z.string(),
});

export type MessageMetadata = z.infer<typeof messageMetadataSchema>;

type weatherTool = InferUITool<typeof getWeather>;
type createDocumentTool = InferUITool<ReturnType<typeof createDocument>>;
type updateDocumentTool = InferUITool<ReturnType<typeof updateDocument>>;
type requestSuggestionsTool = InferUITool<
  ReturnType<typeof requestSuggestions>
>;
type connectWalletTool = InferUITool<ReturnType<typeof connectWallet>>;
type checkBalanceTool = InferUITool<ReturnType<typeof checkBalance>>;
type sendTransactionTool = InferUITool<ReturnType<typeof sendTransaction>>;

export type ChatTools = {
  getWeather: weatherTool;
  createDocument: createDocumentTool;
  updateDocument: updateDocumentTool;
  requestSuggestions: requestSuggestionsTool;
  connectWallet: connectWalletTool;
  checkBalance: checkBalanceTool;
  sendTransaction: sendTransactionTool;
};

export type CustomUIDataTypes = {
  textDelta: string;
  imageDelta: string;
  sheetDelta: string;
  codeDelta: string;
  suggestion: Suggestion;
  appendMessage: string;
  id: string;
  title: string;
  kind: ArtifactKind;
  clear: null;
  finish: null;
  usage: AppUsage;
  // Polkadot/BAWP types
  txDelta: TransactionUpdate;
  walletUpdate: WalletUpdate;
  bawpStateChange: BAWPStateChange;
  'polkadot-wallet': any;
  'polkadot-transaction': any;
};

/**
 * Transaction update for streaming transaction status
 */
export type TransactionUpdate = {
  status:
    | "building"
    | "estimated"
    | "awaiting_signature"
    | "signed"
    | "broadcast"
    | "inBlock"
    | "finalized"
    | "error";
  message: string;
  txHash?: string;
  blockNumber?: number;
  blockHash?: string;
  estimatedFee?: string;
  actualFee?: string;
  extrinsic?: string;
  requiresSignature?: boolean;
  error?: string;
};

/**
 * Wallet connection/status update
 */
export type WalletUpdate = {
  action: "connected" | "disconnected" | "balance_updated" | "chain_changed";
  address?: string;
  chain?: string;
  balance?: {
    free: string;
    reserved: string;
    total: string;
  };
  source?: string; // Wallet extension source
};

/**
 * BAWP state machine state change
 */
export type BAWPStateChange = {
  from: string;
  to: string;
  event: string;
  availableActions: string[];
  timestamp: string;
};

export type ChatMessage = UIMessage<
  MessageMetadata,
  CustomUIDataTypes,
  ChatTools
>;

export type Attachment = {
  name: string;
  url: string;
  contentType: string;
};
