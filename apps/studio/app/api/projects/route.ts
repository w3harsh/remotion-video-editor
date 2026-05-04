import { NextResponse } from "next/server";
import { listStudioProjects, createStudioProject } from "@repo/database";
import { nanoid } from "nanoid";

export async function GET() {
  try {
    const rows = await listStudioProjects();
    return NextResponse.json(rows);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { name?: string };
    const project = await createStudioProject({
      id: nanoid(),
      name: body.name?.trim() || "Untitled Project",
      fps: 60,
      width: 1920,
      height: 1080,
    });
    return NextResponse.json(project);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
