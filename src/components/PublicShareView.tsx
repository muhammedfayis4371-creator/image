"use client";

import React, { useCallback, useState } from "react";
import { Archive, ShieldCheck, FolderOpen, HardDrive, Copy } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { shareOrCopyUrl } from "@/lib/share-utils";
import type { AlbumRecord, MediaItemWithUrls } from "@/types/media";
import { Navbar } from "./Navbar";
import { MediaGallery } from "./MediaGallery";
import { LightboxModal } from "./LightboxModal";
import { LosslessUploader } from "./LosslessUploader";
import { MobileBottomBar } from "./MobileBottomBar";
import { ScrollReveal } from "./ScrollReveal";
import { useToast } from "./ToastProvider";

export function PublicShareView({
  kind,
  shareId,
  album,
  initialItems,
}: {
  kind: "album" | "media";
  shareId: string;
  album?: AlbumRecord;
  initialItems: MediaItemWithUrls[];
}) {
  const { pushToast } = useToast();
  const [items, setItems] = useState<MediaItemWithUrls[]>(initialItems);
  const [lightboxState, setLightboxState] = useState<{
    items: MediaItemWithUrls[];
    index: number;
  } | null>(null);

  const handleUploaded = useCallback((newItem: MediaItemWithUrls) => {
    setItems((prev) => [newItem, ...prev]);
  }, []);

  const handleCopyShareLink = async () => {
    try {
      const outcome = await shareOrCopyUrl({
        title: kind === "album" ? album?.name || "Shared Album" : items[0]?.original_filename || "Shared Media",
        text: "View and download 100% original-quality photos & videos",
        url: window.location.href,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Share link copied",
          description:
            kind === "album"
              ? "Anyone with this link can upload photos/videos and download originals."
              : "Anyone with this link can view and download the original file.",
        });
      }
    } catch {
      pushToast({ kind: "error", title: "Failed to share link" });
    }
  };

  const totalBytes = items.reduce(
    (sum, item) => sum + Number(item.size_bytes || 0),
    0
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-24 md:pb-10 space-y-5 sm:space-y-6">
        <ScrollReveal>
          <section className="glass-panel rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <ShieldCheck className="w-3.5 h-3.5" />
                {kind === "album"
                  ? "Shared Album — Anyone With Link Can Upload & Download"
                  : "Public Lossless Share — No Login Required"}
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {kind === "album" && <FolderOpen className="w-6 h-6 text-sky-500" />}
                <span>
                  {kind === "album"
                    ? album?.name
                    : items[0]?.original_filename}
                </span>
              </h1>

              {album?.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {album.description}
                </p>
              )}

              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <HardDrive className="w-3.5 h-3.5" />
                <span>
                  {items.length} untouched original{" "}
                  {items.length === 1 ? "file" : "files"} ·{" "}
                  {formatBytes(totalBytes)}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <Copy className="w-4 h-4" />
                Copy Link
              </button>

              {kind === "album" && album && items.length > 0 && (
                <a
                  href={`/api/albums/${album.id}/zip?shareId=${encodeURIComponent(
                    shareId
                  )}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-white shadow-lg shadow-sky-500/25 transition-all"
                >
                  <Archive className="w-4 h-4" />
                  Download All as ZIP ({formatBytes(totalBytes)})
                </a>
              )}
            </div>
          </section>
        </ScrollReveal>

        {/* Anyone with an album share link can also upload directly into this shared album */}
        {kind === "album" && album && (
          <ScrollReveal delayMs={60}>
            <LosslessUploader
              albums={[album]}
              selectedAlbumId={album.id}
              lockToAlbum={true}
              onUploaded={handleUploaded}
            />
          </ScrollReveal>
        )}

        <MediaGallery
          items={items}
          isOwner={false}
          shareContextId={shareId}
          onOpenLightbox={(index, filtered) =>
            setLightboxState({ items: filtered, index })
          }
        />
      </main>

      {lightboxState && (
        <LightboxModal
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onNavigate={(index) =>
            setLightboxState((prev) => (prev ? { ...prev, index } : null))
          }
          isOwner={false}
          shareContextId={shareId}
        />
      )}

      <MobileBottomBar
        shareTitle={album?.name || items[0]?.original_filename || "RawPeak Share"}
        showAlbumsButton={false}
      />
    </div>
  );
}
