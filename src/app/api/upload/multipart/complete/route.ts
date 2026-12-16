import { NextResponse } from "next/server";
import {
  abortMultipartUpload,
  completeMultipartUpload,
} from "@/lib/s3";

export async function POST(request: Request) {
  try {
    const { action, storageKey, uploadId, parts } = await request.json();

    if (!storageKey || !uploadId) {
      return NextResponse.json(
        { error: "Missing multipart parameters" },
        { status: 400 }
      );
    }

    if (action === "abort") {
      await abortMultipartUpload({ key: storageKey, uploadId });
      return NextResponse.json({ ok: true });
    }

    if (!Array.isArray(parts) || parts.length === 0) {
      return NextResponse.json(
        { error: "Parts array is required to complete upload" },
        { status: 400 }
      );
    }

    await completeMultipartUpload({
      key: storageKey,
      uploadId,
      parts,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Complete multipart error:", error);
    return NextResponse.json(
      { error: "Failed to complete multipart upload" },
      { status: 500 }
    );
  }
}
