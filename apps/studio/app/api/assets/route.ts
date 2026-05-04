import { NextResponse } from "next/server";
import { listAssets } from "@repo/database";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") ?? undefined;
    const rows = await listAssets(q);
    const mapped = rows.map((a) => ({
      ...a,
      url: a.publicUrl ?? a.proxyUrl ?? a.url,
    }));
    return NextResponse.json(mapped);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
