"use client";

import React, { useCallback, useRef, useState } from "react";
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Film,
  Image as ImageIcon,
  ShieldCheck,
  X,
  FolderOpen,
} from "lucide-react";
import {
  classifyMediaFile,
  formatBytes,
  formatSpeed,
} from "@/lib/format";
import { uploadLosslessFile } from "@/lib/client-uploader";
import type {
  AlbumRecord,
  MediaItemWithUrls,
  UploadQueueItem,
} from "@/types/media";
import { useToast } from "./ToastProvider";

const ACCEPT_ATTR =
  ".jpg,.jpeg,.png,.webp,.heic,.heif,.avif,.tif,.tiff,.raw,.dng,.cr2,.cr3,.nef,.nrw,.arw,.raf,.orf,.rw2,.pef,.mp4,.mov,.mkv,.m4v,.webm,image/*,video/*";

export function LosslessUploader({
  albums,
  selectedAlbumId,
  lockToAlbum = false,
  onUploaded,
}: {
  albums: AlbumRecord[];
  selectedAlbumId: string | null;
  lockToAlbum?: boolean;
  onUploaded: (item: MediaItemWithUrls) => void;
}) {
  const { pushToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const defaultAlbumId =
    selectedAlbumId && selectedAlbumId !== "all" && selectedAlbumId !== "unassigned"
      ? selectedAlbumId
      : "";
  const [albumOverride, setAlbumOverride] = useState<{
    forSelected: string | null;
    value: string;
  } | null>(null);
  const targetAlbumId =
    albumOverride && albumOverride.forSelected === selectedAlbumId
      ? albumOverride.value
      : defaultAlbumId;
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);

  const updateItem = useCallback(
    (id: string, patch: Partial<UploadQueueItem>) => {
      setQueue((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const newItems: UploadQueueItem[] = [];
      for (const file of incoming) {
        const classified = classifyMediaFile(file);
        if (!classified.supported) {
          pushToast({
            kind: "error",
            title: `Unsupported file: ${file.name}`,
            description:
              "Supported: JPG, PNG, WEBP, HEIC, RAW (CR2/CR3/NEF/ARW/DNG/RAF), MP4, MOV, MKV.",
          });
          continue;
        }

        newItems.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          filename: file.name,
          sizeBytes: file.size,
          mediaType: classified.mediaType,
          fileFormat: classified.fileFormat,
          isRaw: classified.isRaw,
          status: "queued",
          progress: 0,
          uploadedBytes: 0,
          speedBytesPerSec: 0,
          etaSeconds: null,
        });
      }

      if (newItems.length === 0) return;
      setQueue((prev) => [...newItems, ...prev]);

      // Process uploads with concurrency of 2 to keep bandwidth saturated cleanly
      const concurrency = 2;
      let cursor = 0;

      const worker = async () => {
        while (cursor < newItems.length) {
          const current = newItems[cursor++];
          try {
            const saved = await uploadLosslessFile({
              file: current.file,
              mediaType: current.mediaType,
              fileFormat: current.fileFormat,
              isRaw: current.isRaw,
              albumId: targetAlbumId || null,
              onStatus: (status) => updateItem(current.id, { status }),
              onProgress: (snap) =>
                updateItem(current.id, {
                  progress: snap.progress,
                  uploadedBytes: snap.uploadedBytes,
                  speedBytesPerSec: snap.speedBytesPerSec,
                  etaSeconds: snap.etaSeconds,
                }),
            });

            updateItem(current.id, {
              status: "done",
              progress: 100,
              uploadedBytes: current.sizeBytes,
            });
            onUploaded(saved);
          } catch (err) {
            const message =
              err instanceof Error ? err.message : "Upload failed";
            updateItem(current.id, { status: "error", error: message });
            pushToast({
              kind: "error",
              title: `Failed: ${current.filename}`,
              description: message,
            });
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(concurrency, newItems.length) }, worker)
      );
    },
    [onUploaded, pushToast, targetAlbumId, updateItem]
  );

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const clearCompleted = () => {
    setQueue((prev) =>
      prev.filter((item) => item.status !== "done" && item.status !== "error")
    );
  };

  return (
    <section id="vault-uploader" className="glass-panel rounded-2xl p-4 sm:p-6 scroll-mt-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-sky-500" />
            Lossless Direct Upload
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Files stream straight to object storage via presigned URLs. Zero
            re-encoding, zero resizing, full EXIF preserved.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          {lockToAlbum && albums[0] ? (
            <span className="text-xs font-semibold px-3 py-2 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
              Uploading to: {albums[0].name}
            </span>
          ) : (
            <select
              value={targetAlbumId}
              onChange={(e) =>
                setAlbumOverride({
                  forSelected: selectedAlbumId,
                  value: e.target.value,
                })
              }
              aria-label="Target album for upload"
              className="text-xs font-medium rounded-xl px-3 py-2 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">No Album (General Vault)</option>
              {albums.map((album) => (
                <option key={album.id} value={album.id}>
                  Album: {album.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Drag and Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-7 sm:p-10 text-center transition-all duration-300 ${
          isDragging
            ? "border-sky-400 bg-sky-500/15 scale-[1.01] shadow-lg shadow-sky-500/15"
            : "border-slate-300/90 dark:border-slate-700/80 hover:border-sky-400/80 dark:hover:border-sky-500/70 bg-slate-50/50 dark:bg-slate-950/35"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void processFiles(e.target.files);
              e.target.value = "";
            }
          }}
        />

        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500/20 to-emerald-500/20 border border-sky-500/25 flex items-center justify-center mb-3.5">
          <UploadCloud className="w-7 h-7 text-sky-500" />
        </div>

        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
          <span className="hidden sm:inline">
            Drag &amp; drop original photos or videos here, or{" "}
          </span>
          <span className="sm:hidden">
            Tap to select original photos &amp; videos from your phone
          </span>
          <span className="hidden sm:inline text-sky-600 dark:text-sky-400 underline underline-offset-4">
            browse files
          </span>
        </p>

        <div className="sm:hidden mt-3">
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-emerald-500 text-white shadow-md shadow-sky-500/20">
            <UploadCloud className="w-4 h-4" />
            Choose Photos / Videos
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800/80">
            JPG · PNG · WEBP · HEIC
          </span>
          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            RAW (CR2/CR3/NEF/ARW/DNG/RAF)
          </span>
          <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25">
            MP4 · MOV · MKV (Multipart)
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
            <ShieldCheck className="w-3 h-3" />
            Bit-for-bit untouched
          </span>
        </div>
      </div>

      {/* Real-time Upload Queue */}
      {queue.length > 0 && (
        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Upload Queue ({queue.length})
            </span>
            <button
              type="button"
              onClick={clearCompleted}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            >
              Clear finished
            </button>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {queue.map((item) => (
              <div
                key={item.id}
                className="rounded-xl p-3 bg-white/70 dark:bg-slate-950/55 border border-slate-200/80 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {item.mediaType === "video" ? (
                        <Film className="w-4 h-4 text-indigo-500" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-sky-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.filename}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{item.fileFormat}</span>
                        <span>•</span>
                        <span>
                          {formatBytes(item.uploadedBytes)} /{" "}
                          {formatBytes(item.sizeBytes)}
                        </span>
                        {item.status === "uploading" &&
                          item.speedBytesPerSec > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-sky-600 dark:text-sky-400 font-semibold">
                                {formatSpeed(item.speedBytesPerSec)}
                              </span>
                            </>
                          )}
                        {item.status === "preparing" && (
                          <span className="text-amber-600 dark:text-amber-400">
                            Reading EXIF &amp; signing URL...
                          </span>
                        )}
                        {item.status === "completing" && (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Saving metadata...
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === "done" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        100%
                      </span>
                    ) : item.status === "error" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQueue((prev) =>
                            prev.filter((q) => q.id !== item.id)
                          )
                        }
                        title={item.error}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500"
                      >
                        <AlertCircle className="w-4 h-4" />
                        Failed
                        <X className="w-3.5 h-3.5 ml-1" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {item.progress}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      item.status === "error"
                        ? "bg-rose-500"
                        : item.status === "done"
                        ? "bg-emerald-500"
                        : "bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400"
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                {item.error && (
                  <p className="mt-1.5 text-[11px] text-rose-500">
                    {item.error}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
