import { createAsset } from "@repo/database";
import type { RenderWebhookPayload } from "@repo/runtime-protocol";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { uploadToR2 } from "../../../../../lib/r2";
import { broadcast } from "../../../../../lib/render-events";

const WEBHOOK_SECRET = process.env.RENDER_WEBHOOK_SECRET ?? "";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "";
const DEFAULT_ORG = "default";

export async function POST(req: Request) {
  if (WEBHOOK_SECRET) {
    const sig = req.headers.get("x-render-secret");
    console.log(
      "[render-webhook] received, secret configured:",
      !!WEBHOOK_SECRET,
      "header present:",
      !!sig,
      "match:",
      sig === WEBHOOK_SECRET,
    );
    if (sig !== WEBHOOK_SECRET) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else {
    console.warn(
      "[render-webhook] RENDER_WEBHOOK_SECRET not set — skipping auth check",
    );
  }

  const body = (await req.json()) as RenderWebhookPayload;
  console.log("[render-webhook] body:", JSON.stringify(body));

  if (body.status === "failed") {
    console.log("[render-webhook] render failed:", body.error);
    broadcast({
      type: "render:failed",
      jobId: body.jobId,
      projectId: body.projectId,
      error: body.error,
    });
    return NextResponse.json({ ok: true });
  }

  try {
    const videoRes = await fetch(body.outputUrl);
    if (!videoRes.ok) {
      throw new Error(`Failed to fetch rendered video: ${videoRes.status}`);
    }

    const contentType = videoRes.headers.get("content-type") ?? "video/mp4";
    const ext = contentType.includes("webm") ? "webm" : "mp4";
    const buffer = Buffer.from(await videoRes.arrayBuffer());

    const id = nanoid();
    const r2Key = `renders/${id}.${ext}`;
    console.log(
      `[render-webhook] uploading to R2: ${r2Key}, size: ${buffer.byteLength}`,
    );
    await uploadToR2(r2Key, buffer, contentType);

    const fileUrl = `${APP_URL}/api/studio/assets/${id}/file`;
    console.log(`[render-webhook] R2 upload done. fileUrl: ${fileUrl}`);

    console.log(`[render-webhook] creating asset in DB: ${id}`);
    await createAsset({
      id,
      organizationId: DEFAULT_ORG,
      name: `Render ${new Date().toISOString().slice(0, 19).replace("T", " ")}`,
      originalName: `${body.jobId}.${ext}`,
      type: "video",
      mimeType: contentType,
      url: fileUrl,
      proxyUrl: fileUrl,
      publicUrl: fileUrl,
      r2Key,
      size: buffer.byteLength,
    });

    broadcast({
      type: "render:complete",
      jobId: body.jobId,
      projectId: body.projectId,
      assetId: id,
      downloadUrl: fileUrl,
    });

    return NextResponse.json({ ok: true, assetId: id });
  } catch (err) {
    console.error("[render-webhook] error processing render result:", err);
    broadcast({
      type: "render:failed",
      jobId: body.jobId,
      projectId: body.projectId,
      error: String(err),
    });
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
