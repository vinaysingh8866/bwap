export const DEFAULT_CHAT_MODEL: string = "chat-model";

export type ChatModel = {
  id: string;
  name: string;
  description: string;
};

export const chatModels: ChatModel[] = [
  {
    id: "chat-model",
    name: "GPT-5",
    description: "OpenAI's latest and most advanced AI model with vision and text capabilities",
  },
  {
    id: "chat-model-reasoning",
    name: "GPT-5 Reasoning",
    description:
      "GPT-5 with advanced chain-of-thought reasoning for complex Polkadot development tasks",
  },
];
