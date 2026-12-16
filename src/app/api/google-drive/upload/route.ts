import { NextResponse } from "next/server";
import { forwardStreamToDriveSession } from "@/lib/google-drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionUri = searchParams.get("sessionUri");

    if (
      !sessionUri ||
      !sessionUri.startsWith("https://www.googleapis.com/upload/drive/v3/files")
    ) {
      return NextResponse.json(
        { error: "Invalid Google Drive upload session URI" },
        { status: 400 }
      );
    }

    const contentType =
      request.headers.get("content-type") || "application/octet-stream";
    const body = await request.arrayBuffer();

    const result = await forwardStreamToDriveSession({
      sessionUri,
      body,
      contentType,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Google Drive proxy upload error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to forward file to Google Drive",
      },
      { status: 500 }
    );
  }
}
