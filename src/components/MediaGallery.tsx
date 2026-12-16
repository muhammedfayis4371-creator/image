"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Copy,
  Globe,
  Lock,
  Trash2,
  Play,
  LayoutGrid,
  Columns3,
  Search,
  Camera,
  Film,
  Sparkles,
  Eye,
} from "lucide-react";
import { formatBytes, formatDuration } from "@/lib/format";
import { shareOrCopyUrl } from "@/lib/share-utils";
import type { MediaItemWithUrls } from "@/types/media";
import { ScrollReveal } from "./ScrollReveal";
import { useToast } from "./ToastProvider";

type FilterKind = "all" | "photo" | "video" | "raw";
type LayoutMode = "masonry" | "grid";

export function MediaGallery({
  items,
  isOwner,
  shareContextId,
  onOpenLightbox,
  onTogglePublic,
  onDelete,
}: {
  items: MediaItemWithUrls[];
  isOwner: boolean;
  shareContextId?: string;
  onOpenLightbox: (indexInFiltered: number, filteredItems: MediaItemWithUrls[]) => void;
  onTogglePublic?: (item: MediaItemWithUrls) => Promise<void>;
  onDelete?: (item: MediaItemWithUrls) => Promise<void>;
}) {
  const { pushToast } = useToast();
  const [layout, setLayout] = useState<LayoutMode>("masonry");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === "photo" && item.media_type !== "photo") return false;
      if (filter === "video" && item.media_type !== "video") return false;
      if (filter === "raw" && !item.is_raw) return false;
      if (
        q &&
        !item.original_filename.toLowerCase().includes(q) &&
        !item.file_format.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, filter, search]);

  const handleCopyLink = async (item: MediaItemWithUrls) => {
    const url = `${window.location.origin}/share/${item.share_id}`;
    try {
      const outcome = await shareOrCopyUrl({
        title: item.original_filename,
        text: "View & download untouched original",
        url,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Share link copied",
          description: item.is_public
            ? `${item.original_filename} is publicly accessible.`
            : "Public access is currently OFF — toggle the globe icon to enable it.",
        });
      }
    } catch {
      pushToast({ kind: "error", title: "Failed to share link" });
    }
  };

  const handleToggle = async (item: MediaItemWithUrls) => {
    if (!onTogglePublic) return;
    setBusyId(item.id);
    try {
      await onTogglePublic(item);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: MediaItemWithUrls) => {
    if (!onDelete) return;
    setBusyId(item.id);
    try {
      await onDelete(item);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div id="vault-gallery" className="space-y-5 scroll-mt-20">
      {/* Gallery Controls Bar */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All Media" },
              { id: "photo", label: "Photos" },
              { id: "video", label: "Videos" },
              { id: "raw", label: "RAW Only" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filter === tab.id
                  ? "bg-sky-600 text-white shadow-sm shadow-sky-600/25"
                  : "bg-white/60 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename or format..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white/80 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="inline-flex rounded-xl p-1 bg-slate-200/70 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setLayout("masonry")}
              className={`p-1.5 rounded-lg transition-colors ${
                layout === "masonry"
                  ? "bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
              title="Masonry layout"
              aria-label="Masonry layout"
            >
              <Columns3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayout("grid")}
              className={`p-1.5 rounded-lg transition-colors ${
                layout === "grid"
                  ? "bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
              title="Uniform grid layout"
              aria-label="Uniform grid layout"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center">
          <Sparkles className="w-10 h-10 text-sky-400 mx-auto mb-3 opacity-80" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            No media items match this view
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {items.length === 0
              ? "Drop original photos or videos above to archive them at 100% quality."
              : "Try switching filters or clearing your search query."}
          </p>
        </div>
      ) : (
        <div
          className={
            layout === "masonry"
              ? "columns-2 sm:columns-2 lg:columns-3 xl:columns-4 gap-3 sm:gap-4 space-y-3 sm:space-y-4"
              : "grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4"
          }
        >
          {filtered.map((item, idx) => {
            const downloadHref = `/api/media/${item.id}/download${
              shareContextId
                ? `?shareId=${encodeURIComponent(shareContextId)}`
                : ""
            }`;

            const previewSrc =
              item.thumbnailUrl ||
              (item.media_type === "photo" && !item.is_raw
                ? item.originalUrl
                : null);

            return (
              <ScrollReveal
                key={item.id}
                delayMs={(idx % 6) * 45}
                className={layout === "masonry" ? "break-inside-avoid" : ""}
              >
                <article className="group glass-card rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:border-sky-400/50 dark:hover:border-sky-500/40">
                  {/* Thumbnail / Preview Area */}
                  <div
                    onClick={() => onOpenLightbox(idx, filtered)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenLightbox(idx, filtered);
                      }
                    }}
                    className={`relative cursor-pointer overflow-hidden bg-slate-200/60 dark:bg-slate-950/70 ${
                      layout === "grid" ? "aspect-[4/3]" : "min-h-[190px]"
                    }`}
                  >
                    {previewSrc ? (
                      <img
                        src={previewSrc}
                        alt={item.original_filename}
                        loading="lazy"
                        className={`w-full ${
                          layout === "grid" ? "h-full object-cover" : "h-auto object-cover"
                        } transition-transform duration-500 group-hover:scale-[1.03]`}
                      />
                    ) : (
                      <div className="w-full h-52 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200">
                        {item.media_type === "video" ? (
                          <Film className="w-10 h-10 text-indigo-400 mb-2" />
                        ) : (
                          <Camera className="w-10 h-10 text-amber-400 mb-2" />
                        )}
                        <span className="text-sm font-mono font-bold tracking-wider">
                          {item.file_format}
                        </span>
                        <span className="text-[11px] text-slate-400 mt-1">
                          Lossless original ready
                        </span>
                      </div>
                    )}

                    {/* Top Format & Status Badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider backdrop-blur-md border ${
                          item.is_raw
                            ? "bg-amber-500/80 text-white border-amber-300/40"
                            : item.media_type === "video"
                            ? "bg-indigo-600/80 text-white border-indigo-300/40"
                            : "bg-slate-900/70 text-white border-white/15"
                        }`}
                      >
                        {item.file_format}
                      </span>

                      {item.duration_seconds != null && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-slate-900/75 text-white border border-white/15 backdrop-blur-md">
                          {formatDuration(item.duration_seconds)}
                        </span>
                      )}
                    </div>

                    {/* Video Play / Photo Inspect Overlay */}
                    <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/25 transition-colors flex items-center justify-center">
                      {item.media_type === "video" ? (
                        <div className="w-12 h-12 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity px-3 py-1.5 rounded-full bg-slate-900/80 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md border border-white/15">
                          <Eye className="w-3.5 h-3.5" />
                          Inspect Original
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="p-3.5 space-y-2.5">
                    <div className="min-w-0">
                      <p
                        className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate"
                        title={item.original_filename}
                      >
                        {item.original_filename}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span>{formatBytes(item.size_bytes)}</span>
                        {item.width && item.height && (
                          <>
                            <span>•</span>
                            <span>
                              {item.width}×{item.height}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                      <a
                        href={downloadHref}
                        className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-sky-500/15 hover:bg-sky-500 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-500/25 transition-colors"
                        title="Download untouched original file"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span className="sm:hidden">Original</span>
                        <span className="hidden sm:inline">Download Original</span>
                      </a>

                      {isOwner && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleToggle(item)}
                            title={
                              item.is_public
                                ? "Public link enabled (click to disable)"
                                : "Private (click to enable public link)"
                            }
                            className={`p-1.5 rounded-lg border transition-colors ${
                              item.is_public
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:text-slate-800 dark:hover:text-slate-200"
                            }`}
                          >
                            {item.is_public ? (
                              <Globe className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleCopyLink(item)}
                            title="Copy public share link"
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDelete(item)}
                            title="Delete file"
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
