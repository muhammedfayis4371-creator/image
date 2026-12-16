import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { createMultipartUpload } from "@/lib/s3";
import { classifyMediaFile, sanitizeFilename } from "@/lib/format";
import { getS3ConfigStatus } from "@/lib/env";
import { createStorageUploadTarget } from "@/lib/vault-store";
import {
  createDriveResumableSession,
  getGoogleDriveStatus,
} from "@/lib/google-drive";

const MULTIPART_THRESHOLD_BYTES = 80 * 1024 * 1024; // 80 MB
const MULTIPART_PART_SIZE_BYTES = 16 * 1024 * 1024; // 16 MB parts

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      filename,
      mimeType,
      sizeBytes,
      hasThumbnail,
    }: {
      filename: string;
      mimeType?: string;
      sizeBytes: number;
      hasThumbnail?: boolean;
    } = body;

    if (!filename || typeof sizeBytes !== "number" || sizeBytes < 0) {
      return NextResponse.json(
        { error: "Invalid file metadata" },
        { status: 400 }
      );
    }

    const classified = classifyMediaFile({
      name: filename,
      type: mimeType ?? "",
    });

    if (!classified.supported) {
      return NextResponse.json(
        {
          error: `Unsupported format (${classified.fileFormat}). Supported: JPG, PNG, WEBP, HEIC, RAW, MP4, MOV, MKV.`,
        },
        { status: 400 }
      );
    }

    const uniquePrefix = nanoid(14);
    const safeName = sanitizeFilename(filename);

    // 1. Prefer Google Drive if connected
    const driveStatus = await getGoogleDriveStatus();
    if (driveStatus.configured) {
      const origin =
        request.headers.get("origin") || new URL(request.url).origin;

      const [uploadUrl, thumbnailUploadUrl] = await Promise.all([
        createDriveResumableSession({
          filename,
          mimeType: classified.mimeType,
          sizeBytes,
          kind: "originals",
          origin,
        }),
        hasThumbnail
          ? createDriveResumableSession({
              filename: `${uniquePrefix}-${safeName}.webp`,
              mimeType: "image/webp",
              kind: "thumbnails",
              origin,
            })
          : Promise.resolve(null),
      ]);

      return NextResponse.json({
        mode: "gdrive",
        uploadUrl,
        thumbnailUploadUrl,
        classified,
      });
    }

    // 2. Otherwise use S3 / Cloudflare R2 (or local fallback if unconfigured)
    const storageKey = `originals/public/${uniquePrefix}-${safeName}`;
    const thumbnailKey = hasThumbnail
      ? `thumbnails/public/${uniquePrefix}.webp`
      : null;

    const thumbnailUploadUrl = thumbnailKey
      ? await createStorageUploadTarget({
          key: thumbnailKey,
          contentType: "image/webp",
        })
      : null;

    const s3Configured = getS3ConfigStatus().configured;

    if (s3Configured && sizeBytes >= MULTIPART_THRESHOLD_BYTES) {
      const uploadId = await createMultipartUpload({
        key: storageKey,
        contentType: classified.mimeType,
      });

      return NextResponse.json({
        mode: "multipart",
        uploadId,
        partSize: MULTIPART_PART_SIZE_BYTES,
        storageKey,
        thumbnailKey,
        thumbnailUploadUrl,
        classified,
      });
    }

    const uploadUrl = await createStorageUploadTarget({
      key: storageKey,
      contentType: classified.mimeType,
    });

    return NextResponse.json({
      mode: "single",
      uploadUrl,
      storageKey,
      thumbnailKey,
      thumbnailUploadUrl,
      classified,
    });
  } catch (error) {
    console.error("Presign error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create upload URL",
      },
      { status: 500 }
    );
  }
}
