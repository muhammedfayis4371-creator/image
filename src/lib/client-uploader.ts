import { inspectMediaReadOnly } from "./client-media";
import type { MediaItemWithUrls, MediaType } from "@/types/media";

export interface UploadProgressSnapshot {
  uploadedBytes: number;
  totalBytes: number;
  progress: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
}

function putBlobWithProgress(
  url: string,
  body: Blob,
  contentType: string,
  onProgress: (loadedBytes: number) => void
): Promise<{ etag?: string; driveFileId?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    if (contentType) {
      xhr.setRequestHeader("Content-Type", contentType);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader("ETag") ?? undefined;
        let driveFileId: string | undefined;
        try {
          if (xhr.responseText) {
            const parsed = JSON.parse(xhr.responseText);
            if (typeof parsed?.id === "string") {
              driveFileId = parsed.id;
            }
          }
        } catch {
          // Non-JSON response (e.g. S3/R2 empty PUT body)
        }
        onProgress(body.size);
        resolve({ etag, driveFileId });
      } else {
        reject(
          new Error(
            `Storage upload failed (${xhr.status} ${xhr.statusText || "Error"})`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Network/CORS error while uploading directly to object storage."
        )
      );
    };

    xhr.onabort = () => {
      reject(new Error("Upload aborted"));
    };

    xhr.send(body);
  });
}

async function putToGoogleDriveWithFallback(
  sessionUri: string,
  body: Blob,
  contentType: string,
  onProgress: (loadedBytes: number) => void
): Promise<string> {
  try {
    const direct = await putBlobWithProgress(
      sessionUri,
      body,
      contentType,
      onProgress
    );
    if (direct.driveFileId) {
      return direct.driveFileId;
    }
  } catch {
    // Fallback to server stream forwarder if browser CORS blocks direct Drive PUT
  }

  const proxied = await putBlobWithProgress(
    `/api/google-drive/upload?sessionUri=${encodeURIComponent(sessionUri)}`,
    body,
    contentType,
    onProgress
  );
  if (!proxied.driveFileId) {
    throw new Error("Google Drive upload completed without file ID");
  }
  return proxied.driveFileId;
}

export async function uploadLosslessFile(params: {
  file: File;
  mediaType: MediaType;
  fileFormat: string;
  isRaw: boolean;
  albumId: string | null;
  onStatus: (
    status: "preparing" | "uploading" | "completing" | "done"
  ) => void;
  onProgress: (snapshot: UploadProgressSnapshot) => void;
}): Promise<MediaItemWithUrls> {
  const { file, mediaType, fileFormat, isRaw, albumId, onStatus, onProgress } =
    params;

  onStatus("preparing");

  // 1. Read-only inspection (EXIF + lightweight grid thumbnail; original file untouched)
  const inspected = await inspectMediaReadOnly(file, mediaType, isRaw);

  // 2. Request upload URL / resumable session from Next.js backend
  const presignRes = await fetch("/api/upload/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      hasThumbnail: Boolean(inspected.thumbnailBlob),
    }),
  });

  if (!presignRes.ok) {
    const errJson = await presignRes.json().catch(() => ({}));
    throw new Error(errJson.error || "Failed to obtain upload URL");
  }

  const presignData = await presignRes.json();
  const {
    mode,
    uploadUrl,
    uploadId,
    partSize,
    thumbnailUploadUrl,
    classified,
  } = presignData;

  let storageKey: string = presignData.storageKey;
  let thumbnailKey: string | null = presignData.thumbnailKey ?? null;

  onStatus("uploading");

  const startTime = performance.now();
  const emitProgress = (loadedBytes: number) => {
    const elapsedSec = Math.max((performance.now() - startTime) / 1000, 0.05);
    const speedBytesPerSec = loadedBytes / elapsedSec;
    const remainingBytes = Math.max(0, file.size - loadedBytes);
    const etaSeconds =
      speedBytesPerSec > 0 ? remainingBytes / speedBytesPerSec : null;
    const progress =
      file.size > 0
        ? Math.min(100, Math.round((loadedBytes / file.size) * 100))
        : 100;

    onProgress({
      uploadedBytes: loadedBytes,
      totalBytes: file.size,
      progress,
      speedBytesPerSec,
      etaSeconds,
    });
  };

  const contentType =
    classified?.mimeType || file.type || "application/octet-stream";

  if (mode === "gdrive") {
    const thumbPromise =
      thumbnailUploadUrl && inspected.thumbnailBlob
        ? putToGoogleDriveWithFallback(
            thumbnailUploadUrl,
            inspected.thumbnailBlob,
            "image/webp",
            () => {}
          )
            .then((id) => {
              thumbnailKey = `gdrive:${id}`;
            })
            .catch(() => {
              thumbnailKey = null;
            })
        : Promise.resolve();

    const originalDriveId = await putToGoogleDriveWithFallback(
      uploadUrl,
      file,
      contentType,
      emitProgress
    );
    storageKey = `gdrive:${originalDriveId}`;
    await thumbPromise;
  } else if (mode === "multipart" && uploadId && partSize) {
    const thumbPromise =
      thumbnailUploadUrl && inspected.thumbnailBlob
        ? putBlobWithProgress(
            thumbnailUploadUrl,
            inspected.thumbnailBlob,
            "image/webp",
            () => {}
          ).catch(() => {})
        : Promise.resolve();

    const totalParts = Math.ceil(file.size / partSize);
    const completedParts: { PartNumber: number; ETag: string }[] = [];
    let committedBytes = 0;

    try {
      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const start = (partNumber - 1) * partSize;
        const end = Math.min(start + partSize, file.size);
        const slice = file.slice(start, end);

        const partSignRes = await fetch("/api/upload/multipart/part", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storageKey, uploadId, partNumber }),
        });

        if (!partSignRes.ok) {
          throw new Error(`Failed to sign part ${partNumber}`);
        }

        const { partUrl } = await partSignRes.json();
        const { etag } = await putBlobWithProgress(
          partUrl,
          slice,
          contentType,
          (partLoaded) => {
            emitProgress(committedBytes + partLoaded);
          }
        );

        committedBytes += slice.size;
        completedParts.push({
          PartNumber: partNumber,
          ETag: etag || "",
        });
      }

      const completeRes = await fetch("/api/upload/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete",
          storageKey,
          uploadId,
          parts: completedParts,
        }),
      });

      if (!completeRes.ok) {
        throw new Error("Failed to finalize multipart upload");
      }
    } catch (err) {
      await fetch("/api/upload/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "abort",
          storageKey,
          uploadId,
        }),
      }).catch(() => {});
      throw err;
    }

    await thumbPromise;
  } else {
    const thumbPromise =
      thumbnailUploadUrl && inspected.thumbnailBlob
        ? putBlobWithProgress(
            thumbnailUploadUrl,
            inspected.thumbnailBlob,
            "image/webp",
            () => {}
          ).catch(() => {})
        : Promise.resolve();

    await putBlobWithProgress(uploadUrl, file, contentType, emitProgress);
    await thumbPromise;
  }

  // 4. Persist metadata
  onStatus("completing");

  const saveRes = await fetch("/api/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      albumId,
      originalFilename: file.name,
      storageKey,
      thumbnailKey,
      mimeType: contentType,
      mediaType,
      fileFormat,
      isRaw,
      sizeBytes: file.size,
      width: inspected.width,
      height: inspected.height,
      durationSeconds: inspected.durationSeconds,
      exifData: inspected.exifData,
    }),
  });

  if (!saveRes.ok) {
    const errJson = await saveRes.json().catch(() => ({}));
    throw new Error(errJson.error || "Failed to save file metadata");
  }

  const { item } = await saveRes.json();
  onStatus("done");
  return item as MediaItemWithUrls;
}
