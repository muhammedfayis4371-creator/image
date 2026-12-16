import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import {
  createLocalFileReadStream,
  getLocalStorageFileInfo,
} from "@/lib/vault-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");
    const contentType =
      searchParams.get("contentType") || "application/octet-stream";
    const downloadName = searchParams.get("download");

    if (!key) {
      return NextResponse.json({ error: "Missing storage key" }, { status: 400 });
    }

    const info = getLocalStorageFileInfo(key);
    if (!info) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const totalSize = info.size;
    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Accept-Ranges", "bytes");

    if (downloadName) {
      const safeAscii = downloadName.replace(/["\\\r\n]/g, "_");
      const encodedUtf8 = encodeURIComponent(downloadName);
      headers.set(
        "Content-Disposition",
        `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`
      );
    }

    const rangeHeader = request.headers.get("range");
    if (rangeHeader && !downloadName) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2]
          ? Math.min(Number(match[2]), totalSize - 1)
          : totalSize - 1;

        if (start >= 0 && start <= end && end < totalSize) {
          const chunkSize = end - start + 1;
          headers.set("Content-Range", `bytes ${start}-${end}/${totalSize}`);
          headers.set("Content-Length", String(chunkSize));
          const stream = createLocalFileReadStream(key, { start, end });
          const webStream = Readable.toWeb(stream) as ReadableStream;
          return new Response(webStream, { status: 206, headers });
        }
      }
    }

    headers.set("Content-Length", String(totalSize));
    const stream = createLocalFileReadStream(key);
    const webStream = Readable.toWeb(stream) as ReadableStream;
    return new Response(webStream, { status: 200, headers });
  } catch (error) {
    console.error("Local file GET error:", error);
    return NextResponse.json(
      { error: "Failed to read stored file" },
      { status: 500 }
    );
  }
}
