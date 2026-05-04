import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const AISTACK_MODELS = ["coding-go", "claude-user"] as const;

function getAiStackBaseUrl() {
  return process.env.AI_STACK_BASE_URL ?? "https://ai.w3.run/v1";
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
