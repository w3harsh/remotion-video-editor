import { NextResponse } from "next/server";
import { listMessages } from "@repo/database";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId required" }, { status: 400 });
  }
  try {
    const msgs = await listMessages(projectId);
    return NextResponse.json(msgs);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
