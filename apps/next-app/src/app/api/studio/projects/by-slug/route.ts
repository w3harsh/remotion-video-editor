import { NextResponse } from "next/server";
import { auth } from "@repo/auth/server";
import { db, and, eq } from "@repo/database";
import { organization, project } from "@repo/database/schema";
import { headers } from "next/headers";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const workspaceSlug = searchParams.get("workspaceSlug");
  const projectSlug = searchParams.get("projectSlug");

  if (!workspaceSlug || !projectSlug) {
    return NextResponse.json({ error: "workspaceSlug and projectSlug are required" }, { status: 400 });
  }

  const [org] = await db()
    .select()
    .from(organization)
    .where(eq(organization.slug, workspaceSlug))
    .limit(1);

  if (!org) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  const [proj] = await db()
    .select()
    .from(project)
    .where(and(eq(project.organizationId, org.id), eq(project.slug, projectSlug)))
    .limit(1);

  if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  return NextResponse.json({
    id: proj.id,
    name: proj.name,
    fps: 30,
    width: 1920,
    height: 1080,
  });
}
