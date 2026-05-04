import { NextResponse } from "next/server";
import { auth } from "@repo/auth/server";
import { headers } from "next/headers";
import { getAsset, deleteAsset } from "@repo/database";
import { deleteFromR2 } from "../../../../../lib/r2";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const asset = await getAsset(id);
    if (!asset) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await deleteFromR2(asset.r2Key);
    await deleteAsset(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
