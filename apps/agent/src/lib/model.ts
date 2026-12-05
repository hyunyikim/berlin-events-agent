import { ChatOpenRouter } from "@langchain/openrouter";
import { CallbackHandler } from "@langfuse/langchain";

// Used by both the agent and the verify step.
export const MODEL = "deepseek/deepseek-v4.1-flash-1017";
const MAX_TOKENS = 16000;

export const model = new ChatOpenRouter({
  model: MODEL,
  apiKey: process.env.OPENROUTER_API_KEY,
  maxTokens: MAX_TOKENS,
});

export const langfuseHandler = new CallbackHandler();
