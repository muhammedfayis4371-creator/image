import { NextResponse } from "next/server";
import {
  deleteMediaRecord,
  hydrateMediaRecord,
  removeStorageKey,
  updateMediaRecord,
} from "@/lib/vault-store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updates: {
      is_public?: boolean;
      album_id?: string | null;
      original_filename?: string;
    } = {};

    if (typeof body.isPublic === "boolean") {
      updates.is_public = body.isPublic;
    }
    if (body.albumId !== undefined) {
      updates.album_id = body.albumId || null;
    }
    if (
      typeof body.originalFilename === "string" &&
      body.originalFilename.trim()
    ) {
      updates.original_filename = body.originalFilename.trim();
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid fields provided for update" },
        { status: 400 }
      );
    }

    const updated = await updateMediaRecord(id, updates);
    if (!updated) {
      return NextResponse.json(
        { error: "Media item not found" },
        { status: 404 }
      );
    }

    const hydrated = await hydrateMediaRecord(updated);
    return NextResponse.json({ item: hydrated });
  } catch (error) {
    console.error("PATCH /api/media/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update media item" },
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
    const deleted = await deleteMediaRecord(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Media item not found" },
        { status: 404 }
      );
    }

    await Promise.allSettled([
      removeStorageKey(deleted.storage_key),
      deleted.thumbnail_key
        ? removeStorageKey(deleted.thumbnail_key)
        : Promise.resolve(),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/media/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete media item" },
      { status: 500 }
    );
  }
}
