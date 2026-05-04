import { NextResponse } from "next/server";
import { auth } from "@repo/auth/server";
import { headers } from "next/headers";
import { listMessages } from "@repo/database";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
