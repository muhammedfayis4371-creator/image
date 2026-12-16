"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Download,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Camera,
  Calendar,
  HardDrive,
  Maximize2,
  Share2,
  Copy,
  Globe,
  Lock,
  Film,
  FileWarning,
  Info,
} from "lucide-react";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import { shareOrCopyUrl } from "@/lib/share-utils";
import type { MediaItemWithUrls } from "@/types/media";
import { useToast } from "./ToastProvider";

export function LightboxModal({
  items,
  activeIndex,
  onClose,
  onNavigate,
  isOwner,
  shareContextId,
  onTogglePublic,
}: {
  items: MediaItemWithUrls[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
  isOwner: boolean;
  shareContextId?: string;
  onTogglePublic?: (item: MediaItemWithUrls) => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [zoomedItemId, setZoomedItemId] = useState<string | null>(null);
  const [errorItemId, setErrorItemId] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const item = items[activeIndex];
  const zoomed = Boolean(item && zoomedItemId === item.id);
  const videoError = Boolean(item && errorItemId === item.id);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && activeIndex > 0) {
        onNavigate(activeIndex - 1);
      }
      if (e.key === "ArrowRight" && activeIndex < items.length - 1) {
        onNavigate(activeIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items.length, onClose, onNavigate]);

  if (!item) return null;

  const downloadHref = `/api/media/${item.id}/download${
    shareContextId ? `?shareId=${encodeURIComponent(shareContextId)}` : ""
  }`;

  const publicUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/share/${item.share_id}`
      : `/share/${item.share_id}`;

  const handleCopyShareLink = async () => {
    try {
      const outcome = await shareOrCopyUrl({
        title: item.original_filename,
        text: "View and download original-quality media",
        url: publicUrl,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Public link copied",
          description: item.is_public
            ? "Anyone with this link can view and download the untouched original."
            : "Enable public access below so visitors can open this link.",
        });
      }
    } catch {
      pushToast({
        kind: "error",
        title: "Could not share link",
      });
    }
  };

  const handleToggle = async () => {
    if (!onTogglePublic) return;
    setToggling(true);
    try {
      await onTogglePublic(item);
    } finally {
      setToggling(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoomed || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      zoomed ||
      touchStartX.current === null ||
      touchStartY.current === null ||
      e.changedTouches.length !== 1
    ) {
      return;
    }

    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    // Horizontal swipe threshold (ignore vertical scroll/gestures)
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && activeIndex < items.length - 1) {
        onNavigate(activeIndex + 1);
      } else if (dx > 0 && activeIndex > 0) {
        onNavigate(activeIndex - 1);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col lg:flex-row"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${item.original_filename}`}
    >
      {/* Main Media Stage */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 flex items-center justify-center p-3 sm:p-8 min-h-0 overflow-hidden touch-pan-y"
      >
        {/* Top bar controls */}
        <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:left-4 sm:right-4 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/10 text-xs text-slate-200 backdrop-blur-md min-w-0">
            <span className="font-mono font-semibold text-sky-400 shrink-0">
              {item.file_format}
            </span>
            <span className="text-slate-500 shrink-0">•</span>
            <span className="truncate max-w-[140px] sm:max-w-xs font-medium">
              {item.original_filename}
            </span>
            <span className="text-slate-500 hidden sm:inline">•</span>
            <span className="hidden sm:inline text-emerald-400 font-semibold shrink-0">
              100% Original
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileInfoOpen((v) => !v)}
              className={`lg:hidden p-2.5 rounded-xl border text-white transition-colors ${
                mobileInfoOpen
                  ? "bg-sky-600 border-sky-400"
                  : "bg-slate-900/80 border-white/10"
              }`}
              aria-label="Toggle file info and EXIF"
            >
              <Info className="w-4 h-4" />
            </button>

            {item.media_type === "photo" && !item.is_raw && (
              <button
                type="button"
                onClick={() =>
                  setZoomedItemId((prev) => (prev === item.id ? null : item.id))
                }
                className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-white transition-colors"
                title={zoomed ? "Fit to screen" : "Zoom in"}
              >
                {zoomed ? (
                  <ZoomOut className="w-4 h-4" />
                ) : (
                  <ZoomIn className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl bg-slate-900/80 hover:bg-rose-600/80 border border-white/10 text-white transition-colors"
              aria-label="Close viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Prev / Next arrows */}
        {activeIndex > 0 && (
          <button
            type="button"
            onClick={() => onNavigate(activeIndex - 1)}
            className="hidden sm:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white transition-all"
            aria-label="Previous media"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {activeIndex < items.length - 1 && (
          <button
            type="button"
            onClick={() => onNavigate(activeIndex + 1)}
            className="hidden sm:flex absolute right-5 top-1/2 -translate-y-1/2 z-20 p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white transition-all"
            aria-label="Next media"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Viewer Body */}
        {item.media_type === "video" ? (
          <div className="w-full max-w-5xl flex flex-col items-center justify-center pt-12 pb-16 lg:py-0">
            {!videoError && item.originalUrl ? (
              <video
                key={item.id}
                src={item.originalUrl}
                controls
                autoPlay
                playsInline
                onError={() => setErrorItemId(item.id)}
                className="max-h-[72vh] lg:max-h-[80vh] w-full rounded-2xl shadow-2xl bg-black border border-white/10"
              />
            ) : (
              <div className="max-w-md w-full rounded-2xl p-6 sm:p-8 text-center bg-slate-900/80 border border-white/10">
                <Film className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-white">
                  {item.file_format} Original Video
                </h3>
                <p className="text-xs text-slate-400 mt-1.5">
                  Your mobile/desktop browser does not natively play this
                  lossless container in-page, but the exact untouched video is
                  ready to download.
                </p>
                <a
                  href={downloadHref}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download Original ({formatBytes(item.size_bytes)})
                </a>
              </div>
            )}
          </div>
        ) : item.is_raw ? (
          <div className="max-w-2xl w-full flex flex-col items-center gap-3 pt-10 pb-14 lg:py-0">
            {item.thumbnailUrl ? (
              <img
                src={item.thumbnailUrl}
                alt={item.original_filename}
                className="max-h-[60vh] lg:max-h-[66vh] w-auto rounded-2xl shadow-2xl border border-white/10 object-contain"
              />
            ) : (
              <div className="w-full max-w-md rounded-2xl p-8 text-center bg-slate-900/80 border border-white/10">
                <FileWarning className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                <p className="text-white font-semibold">
                  Camera {item.file_format} Sensor File
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Browsers cannot natively render unprocessed RAW sensor data.
                </p>
              </div>
            )}
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[11px] sm:text-xs text-center">
              Embedded preview for {item.file_format} RAW. Download original for
              full sensor data.
            </div>
          </div>
        ) : (
          <div
            className={`w-full h-full flex items-center justify-center pt-10 pb-14 lg:py-0 ${
              zoomed ? "overflow-auto cursor-zoom-out" : "cursor-zoom-in"
            }`}
            onClick={() =>
              setZoomedItemId((prev) => (prev === item.id ? null : item.id))
            }
          >
            <img
              src={item.originalUrl || item.thumbnailUrl || ""}
              alt={item.original_filename}
              className={`rounded-xl shadow-2xl transition-transform duration-300 ${
                zoomed
                  ? "max-w-none max-h-none scale-150"
                  : "max-h-[76vh] lg:max-h-[84vh] max-w-full object-contain"
              }`}
            />
          </div>
        )}

        {/* Mobile Bottom Quick Action Bar (always visible on phones) */}
        <div className="lg:hidden absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-20 flex items-center gap-2">
          <a
            href={downloadHref}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 text-white text-xs font-bold shadow-lg shadow-sky-500/25"
          >
            <Download className="w-4 h-4" />
            Download Original ({formatBytes(item.size_bytes)})
          </a>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="px-3.5 py-3 rounded-xl bg-slate-900/90 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
        </div>
      </div>

      {/* Right Metadata & Actions Drawer (Side panel on desktop; toggleable sheet on mobile) */}
      <aside
        className={`${
          mobileInfoOpen ? "flex" : "hidden lg:flex"
        } w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-white/10 bg-slate-900/95 p-5 sm:p-6 flex-col gap-5 overflow-y-auto max-h-[55vh] lg:max-h-screen pb-[max(1.25rem,env(safe-area-inset-bottom))]`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Untouched Original File
            </p>
            <h2 className="text-base font-bold text-white break-all mt-1">
              {item.original_filename}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMobileInfoOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="Hide details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Download Original Button */}
        <a
          href={downloadHref}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-white text-sm font-bold shadow-lg shadow-sky-500/20 transition-all"
        >
          <Download className="w-4 h-4" />
          Download Original ({formatBytes(item.size_bytes)})
        </a>

        {/* Public Share Controls */}
        {isOwner && (
          <div className="rounded-xl p-4 bg-slate-800/70 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {item.is_public ? (
                  <Globe className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-400" />
                )}
                <span className="text-xs font-semibold text-white">
                  Public Share Link
                </span>
              </div>
              <button
                type="button"
                disabled={toggling}
                onClick={handleToggle}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  item.is_public ? "bg-emerald-500" : "bg-slate-600"
                }`}
                aria-label="Toggle public access"
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    item.is_public ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicUrl}
                className="flex-1 min-w-0 text-[11px] font-mono bg-slate-950/70 border border-white/10 rounded-lg px-2.5 py-2 text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Share
              </button>
            </div>

            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Share2 className="w-3 h-3 shrink-0" />
              {item.is_public
                ? "Public access enabled — anyone with this link can view & download."
                : "Private — enable toggle above to share publicly."}
            </p>
          </div>
        )}

        {/* File Specifications */}
        <div className="space-y-2.5 text-xs">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            File Details
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl p-3 bg-slate-800/50 border border-white/5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Resolution</span>
              </div>
              <p className="font-mono font-semibold text-white">
                {item.width && item.height
                  ? `${item.width} × ${item.height}`
                  : "Original"}
              </p>
            </div>

            <div className="rounded-xl p-3 bg-slate-800/50 border border-white/5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <HardDrive className="w-3.5 h-3.5" />
                <span>File Size</span>
              </div>
              <p className="font-mono font-semibold text-white">
                {formatBytes(item.size_bytes)}
              </p>
            </div>

            <div className="rounded-xl p-3 bg-slate-800/50 border border-white/5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Film className="w-3.5 h-3.5" />
                <span>Format</span>
              </div>
              <p className="font-mono font-semibold text-white">
                {item.file_format}
                {item.duration_seconds
                  ? ` · ${formatDuration(item.duration_seconds)}`
                  : ""}
              </p>
            </div>

            <div className="rounded-xl p-3 bg-slate-800/50 border border-white/5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Uploaded</span>
              </div>
              <p className="font-medium text-white truncate">
                {formatDate(item.created_at)}
              </p>
            </div>
          </div>
        </div>

        {/* Preserved EXIF Metadata */}
        {item.exif_data && (
          <div className="space-y-2.5 text-xs">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              Preserved EXIF Metadata
            </h3>
            <div className="rounded-xl p-3.5 bg-slate-800/50 border border-white/5 space-y-2 font-mono text-[11px]">
              {(item.exif_data.make || item.exif_data.model) && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Camera</span>
                  <span className="text-white text-right">
                    {[item.exif_data.make, item.exif_data.model]
                      .filter(Boolean)
                      .join(" ")}
                  </span>
                </div>
              )}
              {item.exif_data.lens && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Lens</span>
                  <span className="text-white text-right">
                    {item.exif_data.lens}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.exif_data.focalLength && (
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-200 border border-white/10">
                    {item.exif_data.focalLength}
                  </span>
                )}
                {item.exif_data.aperture && (
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-200 border border-white/10">
                    {item.exif_data.aperture}
                  </span>
                )}
                {item.exif_data.shutterSpeed && (
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-200 border border-white/10">
                    {item.exif_data.shutterSpeed}
                  </span>
                )}
                {item.exif_data.iso && (
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-200 border border-white/10">
                    ISO {item.exif_data.iso}
                  </span>
                )}
              </div>
              {item.exif_data.takenAt && (
                <div className="flex justify-between gap-2 pt-1 border-t border-white/5">
                  <span className="text-slate-400">Captured</span>
                  <span className="text-slate-200">
                    {formatDate(item.exif_data.takenAt)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
