import { NextResponse } from "next/server";
import { getAsset, deleteAsset } from "@repo/database";
import { deleteFromR2 } from "../../../../lib/r2";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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
