import { NextResponse } from "next/server";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { getAllSettings, setSetting } from "@repo/database";

export async function GET() {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const all = await getAllSettings(organizationId);
    return NextResponse.json(all);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const body = (await req.json()) as { key: string; value: string };
    await setSetting(organizationId, body.key, body.value);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
