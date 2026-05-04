import { NextResponse } from "next/server";
import { getAsset } from "@repo/database";
import { r2 } from "../../../../../../lib/r2";
import { GetObjectCommand } from "@aws-sdk/client-s3";

type CacheEntry = {
  blob: Blob;
  size: number;
  mimeType: string;
  etag: string;
  expiresAt: number;
};

const TTL_MS = 1000 * 60 * 60;
const cache = new Map<string, CacheEntry>();

function evictExpired() {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt < now) cache.delete(key);
  }
}

function cacheHeaders(etag: string) {
  return {
    "Cache-Control": "public, max-age=31536000, immutable",
    ETag: etag,
  };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    evictExpired();

    const clientEtag = req.headers.get("if-none-match");
    const cached = cache.get(id);

    if (cached) {
      if (clientEtag === cached.etag) {
        return new Response(null, {
          status: 304,
          headers: cacheHeaders(cached.etag),
        });
      }
      return new Response(cached.blob, {
        headers: {
          "Content-Type": cached.mimeType,
          "Content-Length": String(cached.size),
          ...cacheHeaders(cached.etag),
        },
      });
    }

    const asset = await getAsset(id);
    if (!asset) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bucketName = process.env.R2_BUCKET_NAME ?? "";
    const s3Res = await r2.send(
      new GetObjectCommand({ Bucket: bucketName, Key: asset.r2Key }),
    );

    if (!s3Res.Body) {
      return NextResponse.json({ error: "Empty body" }, { status: 502 });
    }

    const bytes = await s3Res.Body.transformToByteArray();
    const blob = new Blob([bytes.buffer.slice(0) as ArrayBuffer], {
      type: asset.mimeType,
    });
    const etag = `"${id}"`;

    cache.set(id, {
      blob,
      size: bytes.byteLength,
      mimeType: asset.mimeType,
      etag,
      expiresAt: Date.now() + TTL_MS,
    });

    if (clientEtag === etag) {
      return new Response(null, { status: 304, headers: cacheHeaders(etag) });
    }

    return new Response(blob, {
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Length": String(bytes.byteLength),
        ...cacheHeaders(etag),
      },
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
