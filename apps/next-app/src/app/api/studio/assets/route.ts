import { NextResponse } from "next/server";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { listAssets } from "@repo/database";

export async function GET(req: Request) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? undefined;
    const rows = await listAssets(organizationId, q);
    const mapped = rows.map((a) => ({
      ...a,
      url: (a as typeof a & { publicUrl?: string | null; proxyUrl?: string | null }).publicUrl ?? (a as typeof a & { proxyUrl?: string | null }).proxyUrl ?? a.url,
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
