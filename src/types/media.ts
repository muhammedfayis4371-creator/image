export type MediaType = "photo" | "video";

export interface ExifMetadata {
  make?: string;
  model?: string;
  lens?: string;
  focalLength?: string;
  aperture?: string;
  shutterSpeed?: string;
  iso?: number;
  takenAt?: string;
  colorSpace?: string;
}

export interface AlbumRecord {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  share_id: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  item_count?: number;
  total_bytes?: number;
}

export interface MediaItemRecord {
  id: string;
  owner_id: string;
  album_id: string | null;
  original_filename: string;
  storage_key: string;
  thumbnail_key: string | null;
  mime_type: string;
  media_type: MediaType;
  file_format: string;
  is_raw: boolean;
  size_bytes: number;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  exif_data: ExifMetadata | null;
  share_id: string;
  is_public: boolean;
  created_at: string;
}

export interface MediaItemWithUrls extends MediaItemRecord {
  thumbnailUrl: string | null;
  originalUrl: string;
  downloadUrl: string;
}

export interface UploadQueueItem {
  id: string;
  file: File;
  filename: string;
  sizeBytes: number;
  mediaType: MediaType;
  fileFormat: string;
  isRaw: boolean;
  status:
    | "queued"
    | "preparing"
    | "uploading"
    | "completing"
    | "done"
    | "error";
  progress: number; // 0 - 100
  uploadedBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  error?: string;
  previewUrl?: string;
}
