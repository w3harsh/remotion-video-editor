import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const AISTACK_MODELS = ["coding-plus", "coding-lite", "coding-ultra", "coding-pro", "gpt-4o", "gpt-4o-mini", "oc-zen/claude-sonnet-4-6"] as const;

function getAiStackBaseUrl() {
  return process.env.AI_STACK_BASE_URL ?? "https://ai.w3.run/v1";
}

function rewriteAiStackStream(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) {
              controller.enqueue(encoder.encode(`${line}\n`));
              continue;
            }
            const raw = line.slice(6).trim();
            if (raw === "[DONE]") {
              controller.enqueue(encoder.encode(`${line}\n`));
              continue;
            }
            try {
              const parsed = JSON.parse(raw) as {
                choices?: Array<{
                  delta?: {
                    content?: string | null;
                    reasoning?: string;
                    reasoning_content?: string;
                    reasoning_details?: unknown;
                  };
                  finish_reason?: string | null;
                }>;
              };
              if (parsed.choices) {
                for (const choice of parsed.choices) {
                  if (choice.delta) {
                    const d = choice.delta;
                    const hasRealContent = d.content != null && d.content !== "";
                    if (!hasRealContent) {
                      const reasoning = d.reasoning ?? d.reasoning_content;
                      if (reasoning) {
                        d.content = reasoning;
                      } else {
                        continue;
                      }
                    }
                    const { reasoning: _r, reasoning_content: _rc, reasoning_details: _rd, ...cleaned } = d;
                    choice.delta = cleaned;
                  }
                }
              }
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(parsed)}\n`));
            } catch {
              controller.enqueue(encoder.encode(`${line}\n`));
            }
          }
        }
        if (buffer) {
          controller.enqueue(encoder.encode(buffer));
        }
      } finally {
        controller.close();
        reader.releaseLock();
      }
    },
  });
}

function aiStackFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, init).then((res) => {
    if (!res.body) return res;
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("text/event-stream")) return res;
    const rewritten = rewriteAiStackStream(res.body);
    return new Response(rewritten, {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  });
}

export function buildProvider(provider: string, apiKey: string, model: string) {
  if (provider === "anthropic") {
    return createAnthropic({ apiKey })(model);
  }
  if (provider === "openrouter") {
    return createOpenAI({ apiKey, baseURL: "https://openrouter.ai/api/v1" })(model);
  }
  if (provider === "aistack") {
    return createOpenAICompatible({
      name: "aistack",
      baseURL: getAiStackBaseUrl(),
      apiKey: process.env.AI_STACK_API_KEY ?? apiKey,
      fetch: aiStackFetch,
    }).chatModel(model);
  }
  return createOpenAI({ apiKey })(model);
}

export async function buildProviderWithFallback(
  provider: string,
  apiKey: string,
  models: readonly string[],
  fn: (model: ReturnType<typeof buildProvider>) => Promise<unknown>,
) {
  let lastError: unknown;
  for (const model of models) {
    try {
      return await fn(buildProvider(provider, apiKey, model));
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
