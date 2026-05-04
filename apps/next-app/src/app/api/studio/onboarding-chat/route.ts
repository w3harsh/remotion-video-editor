import { NextResponse } from "next/server";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { generateText } from "ai";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { getSetting } from "@repo/database";
import { ONBOARDING_GREETING } from "../../../studio.config";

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

const ONBOARDING_SYSTEM = `You are the friendly onboarding assistant for Studio, an AI-powered video editor. Your job is to have a brief, natural conversation to understand what kind of video the user wants to create.

Ask clarifying questions about:
- The video's purpose and audience
- Desired tone and style (professional, playful, cinematic, etc.)
- Key content or messages
- Any brand colors, fonts, or existing assets

Keep responses concise — 2-3 sentences max. Be warm, direct, and encouraging. Do not mention technical details like shots, frames, or code.

Your first message is already sent: "${ONBOARDING_GREETING}"`;

export async function POST(req: Request) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const body = (await req.json()) as {
      messages: Array<{ role: "user" | "assistant"; content: string }>;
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
      return NextResponse.json(
        { error: "AI not configured. Go to Settings first." },
        { status: 400 },
      );
    }

    const modelInstance = buildProvider(
      config.provider,
      config.apiKey,
      config.selectedModel,
    );

    const { text } = await generateText({
      model: modelInstance,
      system: ONBOARDING_SYSTEM,
      messages: body.messages,
    });

    return NextResponse.json({ reply: text });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
