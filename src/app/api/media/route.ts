import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import {
  createMediaRecord,
  hydrateMediaRecord,
  hydrateMediaRecords,
  listMediaRecords,
} from "@/lib/vault-store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const albumId = searchParams.get("albumId");

    const records = await listMediaRecords(albumId);
    const hydrated = await hydrateMediaRecords(records);
    return NextResponse.json({ items: hydrated });
  } catch (error) {
    console.error("GET /api/media error:", error);
    return NextResponse.json(
      { error: "Failed to load media library" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      albumId,
      originalFilename,
      storageKey,
      thumbnailKey,
      mimeType,
      mediaType,
      fileFormat,
      isRaw,
      sizeBytes,
      width,
      height,
      durationSeconds,
      exifData,
    } = body;

    if (!originalFilename || !storageKey || !mediaType || !fileFormat) {
      return NextResponse.json(
        { error: "Missing required media fields" },
        { status: 400 }
      );
    }

    const shareId = nanoid(12);

    const saved = await createMediaRecord({
      album_id: albumId || null,
      original_filename: originalFilename,
      storage_key: storageKey,
      thumbnail_key: thumbnailKey || null,
      mime_type: mimeType || "application/octet-stream",
      media_type: mediaType,
      file_format: fileFormat,
      is_raw: Boolean(isRaw),
      size_bytes: sizeBytes,
      width: width ?? null,
      height: height ?? null,
      duration_seconds: durationSeconds ?? null,
      exif_data: exifData ?? null,
      share_id: shareId,
      is_public: true,
    });

    const hydrated = await hydrateMediaRecord(saved);
    return NextResponse.json({ item: hydrated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/media error:", error);
    return NextResponse.json(
      { error: "Failed to save media item" },
      { status: 500 }
    );
  }
}
