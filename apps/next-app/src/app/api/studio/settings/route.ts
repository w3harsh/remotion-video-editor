import { NextResponse } from "next/server";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { getSetting, setSetting } from "@repo/database";

const AI_CONFIG_KEY = "ai_config";

export async function GET() {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const raw = await getSetting(organizationId, AI_CONFIG_KEY);
    if (!raw) return NextResponse.json(null);
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json(null);
  }
}

export async function POST(req: Request) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const body = (await req.json()) as {
      provider: "openai" | "anthropic" | "openrouter";
      apiKey: string;
      selectedModel: string;
    };
    await setSetting(organizationId, AI_CONFIG_KEY, JSON.stringify(body));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
