import { NextResponse } from "next/server";
import { createPresignedPartUrl } from "@/lib/s3";

export async function POST(request: Request) {
  try {
    const { storageKey, uploadId, partNumber } = await request.json();

    if (
      !storageKey ||
      !uploadId ||
      typeof partNumber !== "number" ||
      partNumber < 1
    ) {
      return NextResponse.json(
        { error: "Missing multipart part parameters" },
        { status: 400 }
      );
    }

    const partUrl = await createPresignedPartUrl({
      key: storageKey,
      uploadId,
      partNumber,
    });

    return NextResponse.json({ partUrl });
  } catch (error) {
    console.error("Sign part error:", error);
    return NextResponse.json(
      { error: "Failed to sign upload part" },
      { status: 500 }
    );
  }
}
