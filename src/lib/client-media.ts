import exifr from "exifr";
import type { ExifMetadata, MediaType } from "@/types/media";

export interface InspectedMedia {
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  exifData: ExifMetadata | null;
  thumbnailBlob: Blob | null;
  previewObjectUrl?: string;
}

const THUMB_MAX_DIM = 640;

function formatShutterSpeed(exposureTime?: number): string | undefined {
  if (!exposureTime || !Number.isFinite(exposureTime)) return undefined;
  if (exposureTime >= 1) return `${exposureTime.toFixed(1)}s`;
  const denom = Math.round(1 / exposureTime);
  return `1/${denom}s`;
}

async function blobToWebpThumbnail(
  sourceBlob: Blob
): Promise<{ blob: Blob | null; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(sourceBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Browser could not decode image"));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth;
    const origH = img.naturalHeight;
    const scale = Math.min(1, THUMB_MAX_DIM / Math.max(origW, origH, 1));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob: null, width: origW, height: origH };

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const thumbBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.82)
    );

    return { blob: thumbBlob, width: origW, height: origH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function inspectVideoFile(file: File): Promise<{
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  thumbnailBlob: Blob | null;
}> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error("Video metadata timeout")),
        7000
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("Unsupported video codec in browser preview"));
      };
      video.src = objectUrl;
    });

    const width = video.videoWidth || null;
    const height = video.videoHeight || null;
    const durationSeconds = Number.isFinite(video.duration)
      ? video.duration
      : null;

    let thumbnailBlob: Blob | null = null;

    if (width && height) {
      try {
        const seekTarget =
          durationSeconds && durationSeconds > 1
            ? Math.min(1.0, durationSeconds * 0.15)
            : 0.1;
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(
            () => reject(new Error("Seek timeout")),
            5000
          );
          video.onseeked = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          video.onerror = () => {
            window.clearTimeout(timeout);
            reject(new Error("Seek failed"));
          };
          video.currentTime = seekTarget;
        });

        const scale = Math.min(1, THUMB_MAX_DIM / Math.max(width, height, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/webp", 0.8)
          );
        }
      } catch {
        // Browser may not decode MKV/HEVC video frames; original upload still proceeds untouched
      }
    }

    return { width, height, durationSeconds, thumbnailBlob };
  } catch {
    return {
      width: null,
      height: null,
      durationSeconds: null,
      thumbnailBlob: null,
    };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Inspects a photo or video in read-only mode to extract EXIF metadata and
 * generate a separate lightweight grid thumbnail.
 * The original File object is NEVER modified, resized, or re-encoded.
 */
export async function inspectMediaReadOnly(
  file: File,
  mediaType: MediaType,
  isRaw: boolean
): Promise<InspectedMedia> {
  if (mediaType === "video") {
    const videoInfo = await inspectVideoFile(file);
    return {
      ...videoInfo,
      exifData: null,
    };
  }

  let exifData: ExifMetadata | null = null;
  let width: number | null = null;
  let height: number | null = null;
  let thumbnailBlob: Blob | null = null;

  try {
    const parsed = await exifr.parse(file, {
      pick: [
        "Make",
        "Model",
        "LensModel",
        "FocalLength",
        "FNumber",
        "ExposureTime",
        "ISO",
        "DateTimeOriginal",
        "ExifImageWidth",
        "ExifImageHeight",
        "ImageWidth",
        "ImageHeight",
        "ColorSpace",
      ],
    });

    if (parsed) {
      width = parsed.ExifImageWidth || parsed.ImageWidth || null;
      height = parsed.ExifImageHeight || parsed.ImageHeight || null;

      const meta: ExifMetadata = {
        make: parsed.Make ? String(parsed.Make).trim() : undefined,
        model: parsed.Model ? String(parsed.Model).trim() : undefined,
        lens: parsed.LensModel ? String(parsed.LensModel).trim() : undefined,
        focalLength: parsed.FocalLength
          ? `${Math.round(parsed.FocalLength)}mm`
          : undefined,
        aperture: parsed.FNumber ? `f/${parsed.FNumber}` : undefined,
        shutterSpeed: formatShutterSpeed(parsed.ExposureTime),
        iso: typeof parsed.ISO === "number" ? parsed.ISO : undefined,
        takenAt:
          parsed.DateTimeOriginal instanceof Date
            ? parsed.DateTimeOriginal.toISOString()
            : undefined,
        colorSpace: parsed.ColorSpace ? String(parsed.ColorSpace) : undefined,
      };

      if (Object.values(meta).some((v) => v !== undefined)) {
        exifData = meta;
      }
    }
  } catch {
    // Some formats (e.g. PNG/WEBP) have no EXIF tags
  }

  // Try native browser image decode first (JPG, PNG, WEBP, etc.)
  if (!isRaw) {
    try {
      const rendered = await blobToWebpThumbnail(file);
      thumbnailBlob = rendered.blob;
      width = width ?? rendered.width;
      height = height ?? rendered.height;
    } catch {
      // HEIC on non-Safari browsers may fail native decode; fall back to embedded EXIF thumbnail
    }
  }

  // For RAW/HEIC files, attempt to extract the embedded JPEG preview as grid thumbnail
  if (!thumbnailBlob) {
    try {
      const embedded = await exifr.thumbnail(file);
      if (embedded) {
        const embeddedBlob = new Blob([embedded as BlobPart], {
          type: "image/jpeg",
        });
        const rendered = await blobToWebpThumbnail(embeddedBlob);
        thumbnailBlob = rendered.blob;
        width = width ?? rendered.width;
        height = height ?? rendered.height;
      }
    } catch {
      // Embedded preview not present; gallery renders a sleek RAW format card
    }
  }

  return {
    width,
    height,
    durationSeconds: null,
    exifData,
    thumbnailBlob,
  };
}
