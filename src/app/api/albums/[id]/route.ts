import { NextResponse } from "next/server";
import { deleteAlbumRecord, updateAlbumRecord } from "@/lib/vault-store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updates: {
      is_public?: boolean;
      name?: string;
      description?: string | null;
    } = {};

    if (typeof body.isPublic === "boolean") {
      updates.is_public = body.isPublic;
    }
    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim();
    }
    if (body.description !== undefined) {
      updates.description =
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : null;
    }

    const album = await updateAlbumRecord(id, updates);
    if (!album) {
      return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }

    return NextResponse.json({ album });
  } catch (error) {
    console.error("PATCH /api/albums/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update album" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await deleteAlbumRecord(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/albums/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete album" },
      { status: 500 }
    );
  }
}
