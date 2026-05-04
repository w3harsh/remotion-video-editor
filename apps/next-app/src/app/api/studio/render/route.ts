import type { Shot } from "@/store/studio/types";
import { auth } from "@repo/auth/server";
import type { RenderJob, RenderPayload } from "@repo/runtime-protocol";
import { nanoid } from "nanoid";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

type RenderRequest = {
  fps: number;
  width: number;
  height: number;
  shots: Shot[];
  format?: "mp4" | "webm";
  projectId?: string;
};

function mergeCodeShots(codes: string[]): string {
  if (codes.length === 1) return codes[0] as string;

  const importLines = new Set<string>();
  const bodies: string[] = [];

  for (const code of codes) {
    const lines = code.split("\n");
    const bodyLines: string[] = [];
    for (const line of lines) {
      if (/^\s*import\s/.test(line)) {
        importLines.add(line.trim());
      } else {
        bodyLines.push(line);
      }
    }
    bodies.push(bodyLines.join("\n").trim());
  }

  return [...importLines, "", ...bodies].join("\n");
}

function buildCombinedPayload(
  req: RenderRequest,
): Extract<RenderPayload, { kind: "video" }> {
  const totalFrames = req.shots.reduce((sum, s) => sum + s.durationInFrames, 0);

  const allCode = req.shots
    .map((s) => {
      if (s.payload.mode === "code") return s.payload.code;
      return null;
    })
    .filter(Boolean);

  if (allCode.length > 0 && allCode.length === req.shots.length) {
    return {
      kind: "video",
      mode: "code",
      fps: req.fps,
      durationInFrames: totalFrames,
      width: req.width,
      height: req.height,
      code: mergeCodeShots(allCode as string[]),
    };
  }

  const specShots = req.shots.map((s) =>
    s.payload.mode === "spec"
      ? s.payload.spec
      : { type: "sequence", props: {}, children: [] },
  );

  return {
    kind: "video",
    mode: "spec",
    fps: req.fps,
    durationInFrames: totalFrames,
    width: req.width,
    height: req.height,
    spec: { type: "sequence", props: {}, children: specShots },
  };
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as RenderRequest;

  if (!body.shots?.length) {
    return NextResponse.json({ error: "No shots to render" }, { status: 400 });
  }

  const workerUrl = process.env.RENDER_WORKER_URL ?? "http://localhost:4002";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  const job: RenderJob = {
    jobId: nanoid(),
    projectId: body.projectId,
    webhookUrl: appUrl ? `${appUrl}/api/studio/render/webhook` : undefined,
    payload: buildCombinedPayload(body),
    output: { format: body.format ?? "mp4" },
  };

  const response = await fetch(`${workerUrl}/render`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(job),
  });

  const result = await response.json();
  return NextResponse.json(result, { status: response.ok ? 200 : 502 });
}
