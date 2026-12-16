import { NextResponse } from "next/server";
import {
  hydrateMediaRecord,
  hydrateMediaRecords,
  resolvePublicShare,
} from "@/lib/vault-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ shareId: string }> }
) {
  try {
    const { shareId } = await context.params;
    const resolved = await resolvePublicShare(shareId);

    if (!resolved) {
      return NextResponse.json(
        { error: "Shared link is invalid or public access has been disabled." },
        { status: 404 }
      );
    }

    if (resolved.kind === "album") {
      const items = await hydrateMediaRecords(resolved.items);
      return NextResponse.json({
        kind: "album",
        album: resolved.album,
        items,
      });
    }

    const item = await hydrateMediaRecord(resolved.item);
    return NextResponse.json({
      kind: "media",
      item,
    });
  } catch (error) {
    console.error("GET /api/share/[shareId] error:", error);
    return NextResponse.json(
      { error: "Failed to resolve shared link" },
      { status: 500 }
    );
  }
}
