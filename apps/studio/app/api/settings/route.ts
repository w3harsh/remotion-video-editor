import { NextResponse } from "next/server";
import { getSetting, setSetting } from "@repo/database";

const AI_CONFIG_KEY = "ai_config";

export async function GET() {
  try {
    const raw = await getSetting(AI_CONFIG_KEY);
    if (!raw) return NextResponse.json(null);
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(null);
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      provider: "openai" | "anthropic" | "openrouter";
      apiKey: string;
      selectedModel: string;
    };
    await setSetting(AI_CONFIG_KEY, JSON.stringify(body));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
