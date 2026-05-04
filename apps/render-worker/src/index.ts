import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { URL } from "node:url";
import type { RenderJob } from "@repo/runtime-protocol";
import { attemptRender } from "./render.js";

const port = Number(process.env.PORT ?? 4002);
const rendersDir = path.join(process.cwd(), "renders");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);

  if (req.method === "POST" && url.pathname === "/render") {
    let job: RenderJob;
    try {
      const body = await readJson(req);
      job = validateJob(body);
    } catch (error) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          error:
            error instanceof Error
              ? error.message
              : "Unknown error processing job",
        }),
      );
      return;
    }

    res.writeHead(202, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        jobId: job.jobId,
        status: "accepted",
        message: "Render job accepted. Result will be POSTed to webhookUrl.",
      }),
    );

    runRenderAndNotify(job);
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/renders/")) {
    const filename = path.basename(url.pathname);
    const filePath = path.join(rendersDir, filename);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "File not found" }));
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mimeType = ext === ".webm" ? "video/webm" : "video/mp4";
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      "content-type": mimeType,
      "content-length": stat.size,
      "cache-control": "public, max-age=3600",
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ status: "ok", service: "render-worker" }));
});

server.listen(port, () => {
  console.log(`[render-worker] listening on :${port}`);
});

function runRenderAndNotify(job: RenderJob): void {
  attemptRender(job)
    .then(async (result) => {
      if (!job.webhookUrl) {
        console.log(
          `[render-worker] job ${job.jobId} done (no webhookUrl):`,
          result,
        );
        return;
      }

      const webhookBody = {
        ...result,
        projectId: job.projectId,
      };

      try {
        const webhookHeaders: Record<string, string> = {
          "content-type": "application/json",
        };
        const secret = process.env.RENDER_WEBHOOK_SECRET;
        if (secret) {
          webhookHeaders["x-render-secret"] = secret;
          console.log(
            "[render-worker] sending webhook with x-render-secret header",
          );
        } else {
          console.warn(
            "[render-worker] RENDER_WEBHOOK_SECRET not set — sending webhook without secret",
          );
        }
        console.log(
          `[render-worker] POSTing webhook to ${job.webhookUrl}`,
          JSON.stringify(webhookBody),
        );

        const wRes = await fetch(job.webhookUrl, {
          method: "POST",
          headers: webhookHeaders,
          body: JSON.stringify(webhookBody),
        });
        const wBody = await wRes.text();
        console.log(
          `[render-worker] webhook response for job ${job.jobId}: ${wRes.status} — ${wBody}`,
        );
      } catch (err) {
        console.error(
          `[render-worker] failed to deliver webhook for job ${job.jobId}:`,
          err,
        );
      }
    })
    .catch((err) => {
      console.error(
        `[render-worker] unhandled render error for ${job.jobId}:`,
        err,
      );
    });
}

function readJson(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Array<Buffer> = [];
    req
      .on("data", (chunk) => chunks.push(chunk))
      .on("end", () => {
        try {
          const raw = Buffer.concat(chunks).toString("utf-8");
          resolve(raw ? JSON.parse(raw) : {});
        } catch (error) {
          reject(error);
        }
      })
      .on("error", reject);
  });
}

function validateJob(payload: unknown): RenderJob {
  if (!payload || typeof payload !== "object") {
    throw new Error("Render job body must be an object");
  }

  const job = payload as RenderJob;
  if (!job.jobId) {
    throw new Error("jobId is required");
  }
  if (!job.payload) {
    throw new Error("payload is required");
  }
  return job;
}
