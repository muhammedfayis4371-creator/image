import { NextResponse } from "next/server";
import { PassThrough, Readable } from "node:stream";
import archiver from "archiver";
import { sanitizeFilename } from "@/lib/format";
import {
  getAlbumWithItemsById,
  getStorageObjectReadable,
  resolvePublicShare,
} from "@/lib/vault-store";
import type { AlbumRecord, MediaItemRecord } from "@/types/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function deduplicateName(filename: string, usedNames: Set<string>): string {
  if (!usedNames.has(filename)) {
    usedNames.add(filename);
    return filename;
  }

  const dotIdx = filename.lastIndexOf(".");
  const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  const ext = dotIdx > 0 ? filename.slice(dotIdx) : "";

  let counter = 2;
  let candidate = `${base} (${counter})${ext}`;
  while (usedNames.has(candidate)) {
    counter += 1;
    candidate = `${base} (${counter})${ext}`;
  }
  usedNames.add(candidate);
  return candidate;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const shareId = searchParams.get("shareId");

    let album: AlbumRecord | null = null;
    let items: MediaItemRecord[] = [];

    if (shareId) {
      const resolved = await resolvePublicShare(shareId);
      if (resolved?.kind === "album" && resolved.album.id === id) {
        album = resolved.album;
        items = resolved.items;
      }
    } else {
      const found = await getAlbumWithItemsById(id);
      if (found) {
        album = found.album;
        items = found.items;
      }
    }

    if (!album) {
      return NextResponse.json(
        { error: "Album not found or public access is disabled" },
        { status: 404 }
      );
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Album has no files to archive" },
        { status: 400 }
      );
    }

    const passThrough = new PassThrough();
    const archive = archiver("zip", { store: true });

    archive.on("error", (err) => {
      passThrough.destroy(err);
    });

    archive.pipe(passThrough);

    void (async () => {
      const usedNames = new Set<string>();
      try {
        for (const item of items) {
          const stream = await getStorageObjectReadable(item.storage_key);
          if (!stream) continue;
          const entryName = deduplicateName(item.original_filename, usedNames);
          archive.append(stream, { name: entryName });
        }
        await archive.finalize();
      } catch (err) {
        console.error("ZIP streaming error:", err);
        archive.abort();
        passThrough.destroy(err as Error);
      }
    })();

    const webStream = Readable.toWeb(passThrough) as ReadableStream;
    const safeAlbumName = sanitizeFilename(album.name) || "album";

    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${safeAlbumName}-originals.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/albums/[id]/zip error:", error);
    return NextResponse.json(
      { error: "Failed to build album archive" },
      { status: 500 }
    );
  }
}
