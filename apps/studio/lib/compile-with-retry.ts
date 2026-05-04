import { validateCode, classifyError } from "./validate-code";
import { compileVideoCode } from "@repo/video-runtime/remotion-code/compile";
import { executeVideoCode } from "@repo/video-runtime/remotion-code/execute";

const MAX_RETRIES = 3;

export type RetryResult =
  | { ok: true; component: React.ComponentType }
  | {
      ok: false;
      error: string;
      category: "generated" | "user";
      attempts: number;
    };

export async function compileWithRetry(
  code: string,
  onRetry: (attempt: number, error: string) => Promise<string>,
): Promise<RetryResult> {
  let current = code;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const validation = validateCode(current);
    if (!validation.ok) {
      if (attempt === MAX_RETRIES) {
        return {
          ok: false,
          error: validation.error,
          category: validation.category,
          attempts: attempt,
        };
      }
      current = await onRetry(attempt, validation.error);
      continue;
    }
    try {
      const compiled = compileVideoCode(current);
      const component = executeVideoCode(compiled) as React.ComponentType;
      return { ok: true, component };
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      const category = classifyError(error);
      if (attempt === MAX_RETRIES || category === "user") {
        return { ok: false, error, category, attempts: attempt };
      }
      current = await onRetry(attempt, error);
    }
  }
  return {
    ok: false,
    error: "Max retries exceeded",
    category: "generated",
    attempts: MAX_RETRIES,
  };
}
