import { ChatOpenRouter } from "@langchain/openrouter";
import { CallbackHandler } from "@langfuse/langchain";

import { MAX_TOKENS, MODEL } from "./constants.js";

export const model = new ChatOpenRouter({
  model: MODEL,
  apiKey: process.env.OPENROUTER_API_KEY,
  maxTokens: MAX_TOKENS,
});

export const langfuseHandler = new CallbackHandler();
