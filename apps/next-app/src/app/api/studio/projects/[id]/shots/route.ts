import { NextResponse } from "next/server";
import { auth } from "@repo/auth/server";
import { headers } from "next/headers";
import { listShots, createShot } from "@repo/database";
import { nanoid } from "nanoid";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const shots = await listShots(id);
  return Response.json(shots);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = (await req.json()) as {
    id?: string;
    label: string;
    position: number;
    startFrame: number;
    durationInFrames: number;
    fps: number;
    prompt: string;
    payloadMode: "spec" | "code";
    payloadSpec?: unknown;
    payloadCode?: string;
    media?: unknown;
  };
  const shot = await createShot({
    id: body.id ?? nanoid(),
    projectId: id,
    label: body.label,
    position: body.position,
    startFrame: body.startFrame,
    durationInFrames: body.durationInFrames,
    fps: body.fps,
    prompt: body.prompt,
    payloadMode: body.payloadMode,
    payloadSpec: body.payloadSpec ?? null,
    payloadCode: body.payloadCode ?? null,
    media: body.media ?? [],
  });
  return Response.json(shot, { status: 201 });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { orderedIds } = (await req.json()) as { orderedIds: string[] };
  const { reorderShots } = await import("@repo/database");
  const shots = await reorderShots(id, orderedIds);
  return Response.json(shots);
}
