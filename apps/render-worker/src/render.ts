import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { RenderJob } from "@repo/runtime-protocol";

type RenderResult =
  | {
      jobId: string;
      status: "queued";
      message: string;
      payloadEcho: RenderJob["payload"];
    }
  | {
      jobId: string;
      status: "completed";
      outputUrl: string;
    }
  | {
      jobId: string;
      status: "failed";
      error: string;
    };

export async function attemptRender(job: RenderJob): Promise<RenderResult> {
  if (process.env.ENABLE_REMOTION_RENDER !== "true") {
    return {
      jobId: job.jobId,
      status: "queued",
      message:
        "Remotion rendering is disabled (set ENABLE_REMOTION_RENDER=true to enable).",
      payloadEcho: job.payload,
    };
  }

  try {
    const result = await renderRemotion(job);
    return result;
  } catch (error) {
    return {
      jobId: job.jobId,
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown render failure",
    };
  }
}

async function renderRemotion(job: RenderJob): Promise<RenderResult> {
  const outputDir = path.join(process.cwd(), "renders");
  fs.mkdirSync(outputDir, { recursive: true });

  const entryPoint = path.join(process.cwd(), "remotion", "index.tsx");

  if (job.payload.mode === "code") {
    console.log("[render-worker] code payload:\n", job.payload.code);
  }

  const bundled = await (
    bundle as unknown as (opts: { entryPoint: string }) => Promise<string>
  )({
    entryPoint,
  });

  const { fps, durationInFrames, width, height } = job.payload;

  const inputProps =
    job.payload.mode === "spec"
      ? {
          payload: {
            kind: "video",
            mode: "spec",
            fps,
            durationInFrames,
            width,
            height,
            spec: job.payload.spec,
          },
        }
      : {
          payload: {
            kind: "video",
            mode: "code",
            fps,
            durationInFrames,
            width,
            height,
            code: job.payload.code,
          },
        };

  const composition = await selectComposition({
    serveUrl: bundled,
    id: "dynamic",
    inputProps,
  });

  const outputFormat = job.output.format === "webm" ? "webm" : "mp4";
  const outputExt = outputFormat === "webm" ? ".webm" : ".mp4";
  const outputLocation = path.join(outputDir, `${job.jobId}${outputExt}`);

  await renderMedia({
    composition: {
      ...composition,
      fps,
      durationInFrames,
      width,
      height,
    },
    serveUrl: bundled,
    codec: outputFormat === "webm" ? "vp8" : "h264",
    outputLocation,
    inputProps,
  });

  const publicUrl = process.env.RENDER_PUBLIC_BASE_URL
    ? `${process.env.RENDER_PUBLIC_BASE_URL}/renders/${job.jobId}${outputExt}`
    : outputLocation;

  return {
    jobId: job.jobId,
    status: "completed",
    outputUrl: publicUrl,
  };
}
