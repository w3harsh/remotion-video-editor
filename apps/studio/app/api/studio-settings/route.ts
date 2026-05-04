import { NextResponse } from "next/server";
import { getAllSettings, setSetting } from "@repo/database";

export async function GET() {
  try {
    const all = await getAllSettings();
    return NextResponse.json(all);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { key: string; value: string };
    await setSetting(body.key, body.value);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
