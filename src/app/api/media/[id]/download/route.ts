import { NextResponse } from "next/server";
import {
  getMediaRecordById,
  getStorageDownloadUrl,
  resolvePublicShare,
} from "@/lib/vault-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const shareId = searchParams.get("shareId");
    const asJson = searchParams.get("json") === "1";

    let item = null;

    if (shareId) {
      const resolved = await resolvePublicShare(shareId);
      if (resolved?.kind === "media" && resolved.item.id === id) {
        item = resolved.item;
      } else if (resolved?.kind === "album") {
        item = resolved.items.find((row) => row.id === id) ?? null;
      }
    } else {
      item = await getMediaRecordById(id);
    }

    if (!item) {
      return NextResponse.json(
        { error: "File not found or public access is disabled" },
        { status: 404 }
      );
    }

    const downloadUrl = await getStorageDownloadUrl({
      key: item.storage_key,
      downloadFilename: item.original_filename,
      contentType: item.mime_type,
    });

    if (asJson) {
      return NextResponse.json({
        downloadUrl,
        filename: item.original_filename,
      });
    }

    if (downloadUrl.startsWith("/")) {
      return NextResponse.redirect(new URL(downloadUrl, request.url));
    }

    return NextResponse.redirect(downloadUrl);
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json(
      { error: "Failed to generate original download URL" },
      { status: 500 }
    );
  }
}
