import {
  createAgent,
  createMiddleware,
  modelCallLimitMiddleware,
  toolCallLimitMiddleware,
  toolStrategy,
  ToolMessage,
} from "langchain";

import { webSearchTool, EventFormatSchema } from "./tools.js";
import { EventList } from "@berlin/shared";
import { debug, errorMessage, log, timer } from "../lib/logger.js";
import { buildSystemPrompt } from "./prompt.js";
import { MAX_TURNS, WEB_SEARCH_TOOL_CALL_LIMIT } from "./constants.js";
import { langfuseHandler, model, MODEL } from "../lib/model.js";

function createLoggingMiddleware() {
  let turn = 0;
  let totalTokens = 0;

  const middleware = createMiddleware({
    name: "Logging",
    wrapModelCall: async (request, handler) => {
      turn += 1;
      log("turn_start", {
        turn: `${turn}/${MAX_TURNS}`,
        messages: request.messages.length,
      });
      debug("last_message", request.messages[request.messages.length - 1]);

      const elapsed = timer();
      let response;
      try {
        response = await handler(request);
      } catch (e) {
        log("llm_error", { turn, error: errorMessage(e), tookMs: elapsed() });
        throw e;
      }

      const usage = response.usage_metadata;
      totalTokens += usage?.total_tokens ?? 0;
      log("llm_response", {
        turn,
        tools: response.tool_calls?.map((t) => t.name).join(",") || "none",
        tokensIn: usage?.input_tokens,
        tokensOut: usage?.output_tokens,
        tookMs: elapsed(),
      });
      debug("llm_response_raw", response);
      return response;
    },
    wrapToolCall: async (request, handler) => {
      const toolInfo = {
        turn,
        tool: request.toolCall.name,
        callId: request.toolCall.id,
      };
      const elapsed = timer();
      log("tool_start", { ...toolInfo, args: request.toolCall.args });

      try {
        const result = await handler(request);
        log("tool_done", { ...toolInfo, tookMs: elapsed() });
        return result;
      } catch (e) {
        // Send the error back to the model so it can try again.
        log("tool_error", {
          ...toolInfo,
          error: errorMessage(e),
          tookMs: elapsed(),
        });
        return new ToolMessage({
          content: String(e),
          tool_call_id: request.toolCall.id ?? "",
          name: request.toolCall.name,
          status: "error",
        });
      }
    },
  });

  return { middleware, stats: () => ({ turns: turn, totalTokens }) };
}

export async function runAgent({
  from,
  to,
}: {
  from: string;
  to: string;
}): Promise<EventList> {
  const query = `Berlin events happening from ${from} to ${to}.`;
  const runElapsed = timer();
  log("run_start", { query, model: MODEL, maxTurns: MAX_TURNS });

  const logging = createLoggingMiddleware();

  const eventsAgent = createAgent({
    model,
    tools: [webSearchTool],
    systemPrompt: buildSystemPrompt(WEB_SEARCH_TOOL_CALL_LIMIT),
    responseFormat: toolStrategy(EventFormatSchema),
    middleware: [
      modelCallLimitMiddleware({ runLimit: MAX_TURNS, exitBehavior: "error" }),
      toolCallLimitMiddleware({
        toolName: "web_search",
        runLimit: WEB_SEARCH_TOOL_CALL_LIMIT,
        exitBehavior: "continue",
      }),
      logging.middleware,
    ],
  });

  const result = await eventsAgent.invoke(
    { messages: [{ role: "user", content: query }] },
    {
      recursionLimit: 100,
      callbacks: [langfuseHandler],
      runName: "berlin-events-agent",
      tags: ["prompt-v1"],
    },
  );

  const events = result.structuredResponse?.events;
  if (!events) {
    const last = result.messages[result.messages.length - 1];
    log("unexpected_finish", {
      ...logging.stats(),
      contentPreview:
        typeof last?.content === "string" ? last.content : undefined,
    });
    throw new Error("Model ended without calling event_format");
  }

  log("run_done", {
    events: events.length,
    ...logging.stats(),
    tookMs: runElapsed(),
  });
  debug("final_events", events);
  return events;
}
