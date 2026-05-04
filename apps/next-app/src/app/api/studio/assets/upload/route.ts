import { NextResponse } from "next/server";
import { getBetterAuthServer } from "@repo/auth/server";
import { headers } from "next/headers";
import { nanoid } from "nanoid";
import { createAsset } from "@repo/database";
import { uploadToR2 } from "../../../../../lib/r2";

export async function POST(req: Request) {
  try {
    const rawSession = await getBetterAuthServer().getAuthInstance().api.getSession({ headers: await headers() });
    const session = rawSession;
    if (!rawSession) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = rawSession?.session?.activeOrganizationId ?? "default";

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const name = (formData.get("name") as string | null) ?? "";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const id = nanoid();
    const ext = file.name.split(".").pop() ?? "";
    const r2Key = `${id}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    await uploadToR2(r2Key, buffer, file.type);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const fileUrl = `${appUrl}/api/studio/assets/${id}/file`;

    const mimeType = file.type;
    const type = mimeType.startsWith("image/")
      ? "image"
      : mimeType.startsWith("video/")
        ? "video"
        : "audio";

    const asset = await createAsset({
      id,
      organizationId,
      name: name || file.name,
      originalName: file.name,
      type: type as "image" | "video" | "audio",
      mimeType,
      url: fileUrl,
      proxyUrl: fileUrl,
      publicUrl: fileUrl,
      r2Key,
      size: file.size,
    });

    return NextResponse.json(asset);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
