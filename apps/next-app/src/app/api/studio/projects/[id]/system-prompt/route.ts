import { NextResponse } from "next/server";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { getSetting, setSetting } from "@repo/database";
import { SYSTEM_PROMPT_GENERATOR_PROMPT } from "../../../../../studio.config";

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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const { id: projectId } = await params;
    const body = (await req.json()) as { description: string };

    if (!body.description?.trim()) {
      return NextResponse.json(
        { error: "description is required" },
        { status: 400 },
      );
    }

    const raw = await getSetting(organizationId, "ai_config");
    const config = raw
      ? (JSON.parse(raw) as {
          provider: string;
          apiKey: string;
          selectedModel: string;
        })
      : null;

    if (!config) {
      return NextResponse.json({ systemPrompt: "" });
    }

    const modelInstance = buildProvider(
      config.provider,
      config.apiKey,
      config.selectedModel,
    );

    const { text } = await generateText({
      model: modelInstance,
      prompt: SYSTEM_PROMPT_GENERATOR_PROMPT + body.description,
    });

    const key = `project_system_prompt_${projectId}`;
    await setSetting(organizationId, key, text.trim());

    return NextResponse.json({ systemPrompt: text.trim() });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
