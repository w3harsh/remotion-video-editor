import { updateShot, deleteShot } from "@repo/database";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; shotId: string }> },
) {
  const { shotId } = await params;
  const body = (await req.json()) as {
    label?: string;
    position?: number;
    startFrame?: number;
    durationInFrames?: number;
    prompt?: string;
    payloadMode?: "spec" | "code";
    payloadSpec?: unknown;
    payloadCode?: string;
    media?: unknown;
  };
  const shot = await updateShot(shotId, body);
  return Response.json(shot);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; shotId: string }> },
) {
  const { shotId } = await params;
  await deleteShot(shotId);
  return new Response(null, { status: 204 });
}
