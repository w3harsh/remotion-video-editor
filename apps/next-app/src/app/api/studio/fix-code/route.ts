import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { getSetting } from "@repo/database";

function buildProvider(provider: string, apiKey: string, model: string) {
  if (provider === "anthropic") {
    const client = createAnthropic({ apiKey });
    return client(model);
  }
  if (provider === "openrouter") {
    const client = createOpenAI({
      apiKey,
      baseURL: "https://openrouter.ai/api/v1",
    });
    return client(model);
  }
  const client = createOpenAI({ apiKey });
  return client(model);
}

export async function POST(req: Request) {
  const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

  const body = (await req.json()) as {
    code: string;
    error: string;
    projectId: string;
  };

  const raw = await getSetting(organizationId, "ai_config");
  const config = raw
    ? (JSON.parse(raw) as {
        provider: string;
        apiKey: string;
        selectedModel: string;
      })
    : null;

  if (!config) {
    return new Response(JSON.stringify({ error: "AI not configured." }), {
      status: 400,
    });
  }

  const model = buildProvider(
    config.provider,
    config.apiKey,
    config.selectedModel,
  );

  const prompt = `You are fixing a Remotion video code shot that failed to compile or run.

The code uses these globals (no imports needed):
- React — full React
- Remotion — destructure: const { useCurrentFrame, useVideoConfig, interpolate, spring, AbsoluteFill, Sequence, Img, Audio, Video, Easing, random } = Remotion;
- recharts — recharts library
- require("@repo/design-system") — design system components

Rules:
- No import statements
- Must export a default React component
- Fix ONLY the error, keep everything else the same

Error:
${body.error}

Code to fix:
\`\`\`tsx
${body.code}
\`\`\`

Return ONLY the fixed code with no markdown fences, no explanation.`;

  const result = await generateText({ model, prompt });

  const code = result.text
    .trim()
    .replace(/^```(?:tsx?|jsx?)?\n?/, "")
    .replace(/\n?```$/, "");

  return new Response(JSON.stringify({ code }), {
    headers: { "Content-Type": "application/json" },
  });
}
