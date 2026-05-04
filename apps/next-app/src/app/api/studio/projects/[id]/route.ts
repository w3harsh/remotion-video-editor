import { NextResponse } from "next/server";
import { auth } from "@repo/auth/server";
import { db, eq } from "@repo/database";
import { project } from "@repo/database/schema";
import { headers } from "next/headers";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { name } = (await request.json()) as { name: string };

  if (!name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const [updated] = await db()
    .update(project)
    .set({ name: name.trim() })
    .where(eq(project.id, id))
    .returning();

  if (!updated) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  return NextResponse.json(updated);
}
