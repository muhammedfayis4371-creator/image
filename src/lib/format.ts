import type { MediaType } from "@/types/media";

export const RAW_EXTENSIONS = new Set([
  "raw",
  "dng",
  "cr2",
  "cr3",
  "nef",
  "nrw",
  "arw",
  "sr2",
  "srf",
  "raf",
  "orf",
  "rw2",
  "pef",
  "srw",
  "3fr",
  "iiq",
]);

export const PHOTO_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "heic",
  "heif",
  "avif",
  "tiff",
  "tif",
  ...RAW_EXTENSIONS,
]);

export const VIDEO_EXTENSIONS = new Set([
  "mp4",
  "mov",
  "mkv",
  "m4v",
  "webm",
  "avi",
]);

export const ACCEPTED_UPLOAD_EXTENSIONS = new Set([
  ...PHOTO_EXTENSIONS,
  ...VIDEO_EXTENSIONS,
]);

export function getFileExtension(filename: string): string {
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return parts[parts.length - 1].toLowerCase();
}

export function classifyMediaFile(file: {
  name: string;
  type: string;
}): {
  supported: boolean;
  mediaType: MediaType;
  fileFormat: string;
  isRaw: boolean;
  mimeType: string;
} {
  const ext = getFileExtension(file.name);
  const isRaw = RAW_EXTENSIONS.has(ext);

  if (VIDEO_EXTENSIONS.has(ext) || file.type.startsWith("video/")) {
    const format = (ext || file.type.split("/")[1] || "VIDEO").toUpperCase();
    const fallbackMime =
      ext === "mkv"
        ? "video/x-matroska"
        : ext === "mov"
        ? "video/quicktime"
        : "video/mp4";
    return {
      supported: VIDEO_EXTENSIONS.has(ext) || file.type.startsWith("video/"),
      mediaType: "video",
      fileFormat: format,
      isRaw: false,
      mimeType: file.type || fallbackMime,
    };
  }

  if (PHOTO_EXTENSIONS.has(ext) || file.type.startsWith("image/")) {
    const format = (ext || file.type.split("/")[1] || "IMAGE").toUpperCase();
    const fallbackMime =
      ext === "heic" || ext === "heif"
        ? "image/heic"
        : isRaw
        ? "application/octet-stream"
        : "image/jpeg";
    return {
      supported: PHOTO_EXTENSIONS.has(ext) || file.type.startsWith("image/"),
      mediaType: "photo",
      fileFormat: format,
      isRaw,
      mimeType: file.type || fallbackMime,
    };
  }

  return {
    supported: false,
    mediaType: "photo",
    fileFormat: ext.toUpperCase() || "UNKNOWN",
    isRaw: false,
    mimeType: file.type || "application/octet-stream",
  };
}

export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1
  );
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : decimals)} ${sizes[i]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "0 KB/s";
  return `${formatBytes(bytesPerSec, 1)}/s`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "";
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatDate(isoString: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}
