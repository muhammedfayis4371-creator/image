import { NextResponse } from "next/server";
import { fetchDriveMediaResponse } from "@/lib/google-drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get("fileId");
    const contentType =
      searchParams.get("contentType") || "application/octet-stream";
    const downloadName = searchParams.get("download");

    if (!fileId) {
      return NextResponse.json({ error: "Missing fileId" }, { status: 400 });
    }

    const rangeHeader = !downloadName ? request.headers.get("range") : null;
    const driveRes = await fetchDriveMediaResponse({ fileId, rangeHeader });

    if (!driveRes.ok && driveRes.status !== 206) {
      return NextResponse.json(
        { error: `Google Drive returned ${driveRes.status}` },
        { status: driveRes.status }
      );
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      driveRes.headers.get("content-type") || contentType
    );
    headers.set("Accept-Ranges", "bytes");

    const len = driveRes.headers.get("content-length");
    if (len) headers.set("Content-Length", len);

    const contentRange = driveRes.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    if (downloadName) {
      const safeAscii = downloadName.replace(/["\\\r\n]/g, "_");
      const encodedUtf8 = encodeURIComponent(downloadName);
      headers.set(
        "Content-Disposition",
        `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`
      );
    }

    return new Response(driveRes.body, {
      status: driveRes.status === 206 ? 206 : 200,
      headers,
    });
  } catch (error) {
    console.error("Google Drive file GET error:", error);
    return NextResponse.json(
      { error: "Failed to stream file from Google Drive" },
      { status: 500 }
    );
  }
}
