"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FolderPlus,
  FolderOpen,
  Archive,
  Globe,
  Lock,
  Copy,
  Trash2,
  HardDrive,
  Image as ImageIcon,
  Share2,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { formatBytes } from "@/lib/format";
import { shareOrCopyUrl } from "@/lib/share-utils";
import type { AlbumRecord, MediaItemWithUrls } from "@/types/media";
import { Navbar } from "./Navbar";
import { LosslessUploader } from "./LosslessUploader";
import { MediaGallery } from "./MediaGallery";
import { LightboxModal } from "./LightboxModal";
import { MobileBottomBar } from "./MobileBottomBar";
import { ScrollReveal } from "./ScrollReveal";
import { useToast } from "./ToastProvider";
import {
  GoogleDriveCard,
  type DriveConnectionInfo,
} from "./GoogleDriveCard";

export function VaultDashboard({
  initialAlbums,
  initialItems,
  cloudConfigured,
  driveStatus,
  s3Configured,
}: {
  initialAlbums: AlbumRecord[];
  initialItems: MediaItemWithUrls[];
  cloudConfigured: boolean;
  driveStatus: DriveConnectionInfo;
  s3Configured: boolean;
}) {
  const { pushToast } = useToast();

  const [albums, setAlbums] = useState<AlbumRecord[]>(initialAlbums);
  const [items, setItems] = useState<MediaItemWithUrls[]>(initialItems);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>("all");
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState("");
  const [showNewAlbumInput, setShowNewAlbumInput] = useState(false);

  const [lightboxState, setLightboxState] = useState<{
    items: MediaItemWithUrls[];
    index: number;
  } | null>(null);

  const visibleItems = useMemo(() => {
    if (selectedAlbumId === "all") return items;
    if (selectedAlbumId === "unassigned") {
      return items.filter((item) => !item.album_id);
    }
    return items.filter((item) => item.album_id === selectedAlbumId);
  }, [items, selectedAlbumId]);

  const activeAlbum = useMemo(
    () => albums.find((a) => a.id === selectedAlbumId) ?? null,
    [albums, selectedAlbumId]
  );

  const totalBytes = useMemo(
    () => items.reduce((acc, item) => acc + Number(item.size_bytes || 0), 0),
    [items]
  );

  const publicCount = useMemo(
    () =>
      items.filter((i) => i.is_public).length +
      albums.filter((a) => a.is_public).length,
    [items, albums]
  );

  const refreshLibrary = useCallback(async () => {
    try {
      const [albumsRes, mediaRes] = await Promise.all([
        fetch("/api/albums"),
        fetch("/api/media"),
      ]);
      if (albumsRes.ok) {
        const data = await albumsRes.json();
        setAlbums(data.albums ?? []);
      }
      if (mediaRes.ok) {
        const data = await mediaRes.json();
        setItems(data.items ?? []);
      }
    } catch {
      // Ignore silent refresh error
    }
  }, []);

  useEffect(() => {
    setAlbums(initialAlbums);
    setItems(initialItems);
  }, [initialAlbums, initialItems]);

  const handleUploaded = useCallback((newItem: MediaItemWithUrls) => {
    setItems((prev) => [newItem, ...prev]);
    if (newItem.album_id) {
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === newItem.album_id
            ? {
                ...a,
                item_count: (a.item_count ?? 0) + 1,
                total_bytes: (a.total_bytes ?? 0) + newItem.size_bytes,
              }
            : a
        )
      );
    }
  }, []);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    setCreatingAlbum(true);
    try {
      const res = await fetch("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newAlbumName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create album");

      setAlbums((prev) => [data.album, ...prev]);
      setSelectedAlbumId(data.album.id);
      setNewAlbumName("");
      setShowNewAlbumInput(false);
      pushToast({
        kind: "success",
        title: `Album "${data.album.name}" created`,
        description: "Anyone with its share link can upload & download.",
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Failed to create album",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCreatingAlbum(false);
    }
  };

  const handleToggleAlbumPublic = async (album: AlbumRecord) => {
    const next = !album.is_public;
    try {
      const res = await fetch(`/api/albums/${album.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");

      setAlbums((prev) =>
        prev.map((a) => (a.id === album.id ? { ...a, is_public: next } : a))
      );
      pushToast({
        kind: "success",
        title: next
          ? `Album "${album.name}" link enabled`
          : `Album "${album.name}" link disabled`,
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Could not update album sharing",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleCopyAlbumLink = async (album: AlbumRecord) => {
    const url = `${window.location.origin}/share/${album.share_id}`;
    try {
      const outcome = await shareOrCopyUrl({
        title: album.name,
        text: "Upload and download 100% lossless photos & videos",
        url,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Album share link copied",
          description: album.is_public
            ? "Anyone with this link can view, upload photos/videos, and download originals or ZIP."
            : "Enable Public Link on this album so visitors can open it.",
        });
      }
    } catch {
      pushToast({ kind: "error", title: "Could not share album link" });
    }
  };

  const handleDeleteAlbum = async (album: AlbumRecord) => {
    if (
      !window.confirm(
        `Delete album "${album.name}"? Media files will remain in All Files.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/albums/${album.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete album");
      setAlbums((prev) => prev.filter((a) => a.id !== album.id));
      setItems((prev) =>
        prev.map((item) =>
          item.album_id === album.id ? { ...item, album_id: null } : item
        )
      );
      setSelectedAlbumId("all");
      pushToast({ kind: "info", title: `Album "${album.name}" deleted` });
    } catch {
      pushToast({ kind: "error", title: "Could not delete album" });
    }
  };

  const handleToggleItemPublic = async (item: MediaItemWithUrls) => {
    const next = !item.is_public;
    try {
      const res = await fetch(`/api/media/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");

      const updated: MediaItemWithUrls = data.item;
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
      setLightboxState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((i) => (i.id === item.id ? updated : i)),
            }
          : null
      );

      pushToast({
        kind: "success",
        title: next ? "Public link enabled" : "Public link disabled",
        description: next
          ? `${item.original_filename} is accessible via /share/${item.share_id}`
          : "Public access disabled for this file.",
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Failed to toggle share access",
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteItem = async (item: MediaItemWithUrls) => {
    if (
      !window.confirm(
        `Permanently delete "${item.original_filename}" from storage?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/media/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");

      setItems((prev) => prev.filter((i) => i.id !== item.id));
      void refreshLibrary();
      pushToast({
        kind: "info",
        title: `Deleted ${item.original_filename}`,
      });
    } catch {
      pushToast({ kind: "error", title: "Failed to delete file" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 pb-24 md:pb-10 space-y-5 sm:space-y-7">
        {/* Open Vault Header */}
        <ScrollReveal>
          <section className="glass-panel rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <Sparkles className="w-3.5 h-3.5" />
                Open Lossless Vault · No Account Needed · Anyone With Link Can Upload &amp; Download
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                100% Original-Quality Photo &amp; Video Vault
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Drop RAW photos, HEIC, JPG, PNG, or 4K MOV/MKV/MP4 videos below.
                Every file stays bit-for-bit untouched with EXIF intact.
                {!cloudConfigured && (
                  <span className="ml-1.5 text-sky-600 dark:text-sky-400 font-medium">
                    (Running in instant local lossless disk mode — add Supabase &amp; R2/S3 keys in .env.local anytime for cloud object storage.)
                  </span>
                )}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="rounded-2xl p-3.5 bg-white/60 dark:bg-slate-950/55 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
                  <span>Files</span>
                </div>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {items.length}
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-white/60 dark:bg-slate-950/55 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <HardDrive className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Size</span>
                </div>
                <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                  {formatBytes(totalBytes)}
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-white/60 dark:bg-slate-950/55 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Share2 className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Links</span>
                </div>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {publicCount}
                </p>
              </div>
            </div>
          </section>
        </ScrollReveal>

        {/* Google Drive / Storage Backend Connection */}
        <ScrollReveal delayMs={30}>
          <React.Suspense fallback={null}>
            <GoogleDriveCard
              initialStatus={driveStatus}
              s3Configured={s3Configured}
            />
          </React.Suspense>
        </ScrollReveal>

        {/* Lossless Uploader */}
        <ScrollReveal delayMs={60}>
          <LosslessUploader
            albums={albums}
            selectedAlbumId={selectedAlbumId}
            onUploaded={handleUploaded}
          />
        </ScrollReveal>

        {/* Albums & Folders Bar */}
        <ScrollReveal delayMs={110}>
          <section id="vault-albums" className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4 scroll-mt-20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-sky-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Shared Albums &amp; Folders
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowNewAlbumInput((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                New Album
              </button>
            </div>

            {showNewAlbumInput && (
              <form
                onSubmit={handleCreateAlbum}
                className="flex items-center gap-2 max-w-md"
              >
                <input
                  type="text"
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="e.g. Mountain Trip Originals"
                  className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl bg-white/85 dark:bg-slate-950/75 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={creatingAlbum}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
                >
                  {creatingAlbum ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Create
                </button>
              </form>
            )}

            <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto gap-2 pb-1">
              <button
                type="button"
                onClick={() => setSelectedAlbumId("all")}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                  selectedAlbumId === "all"
                    ? "bg-sky-600 text-white border-sky-500 shadow-sm"
                    : "bg-white/60 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                All Files ({items.length})
              </button>

              <button
                type="button"
                onClick={() => setSelectedAlbumId("unassigned")}
                className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                  selectedAlbumId === "unassigned"
                    ? "bg-sky-600 text-white border-sky-500 shadow-sm"
                    : "bg-white/60 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                Unsorted ({items.filter((i) => !i.album_id).length})
              </button>

              {albums.map((album) => {
                const count = items.filter(
                  (i) => i.album_id === album.id
                ).length;
                return (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => setSelectedAlbumId(album.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                      selectedAlbumId === album.id
                        ? "bg-sky-600 text-white border-sky-500 shadow-sm"
                        : "bg-white/60 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {album.is_public ? (
                      <Globe className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Lock className="w-3 h-3 opacity-60" />
                    )}
                    <span>{album.name}</span>
                    <span className="opacity-70">({count})</span>
                  </button>
                );
              })}
            </div>

            {activeAlbum && (
              <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeAlbum.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {visibleItems.length} original files ·{" "}
                    {formatBytes(
                      visibleItems.reduce(
                        (s, i) => s + Number(i.size_bytes || 0),
                        0
                      )
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {visibleItems.length > 0 && (
                    <a
                      href={`/api/albums/${activeAlbum.id}/zip`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-white shadow-md shadow-sky-500/20 transition-all"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Download All as ZIP
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleToggleAlbumPublic(activeAlbum)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      activeAlbum.is_public
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                        : "bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {activeAlbum.is_public ? (
                      <>
                        <Globe className="w-3.5 h-3.5" />
                        Link Enabled
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        Link Disabled
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyAlbumLink(activeAlbum)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Album Link
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteAlbum(activeAlbum)}
                    className="p-2 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 transition-colors"
                    title="Delete album"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </ScrollReveal>

        {/* Responsive Masonry / Grid Gallery */}
        <MediaGallery
          items={visibleItems}
          isOwner={true}
          onOpenLightbox={(index, filtered) =>
            setLightboxState({ items: filtered, index })
          }
          onTogglePublic={handleToggleItemPublic}
          onDelete={handleDeleteItem}
        />
      </main>

      {/* Lightbox & Video Player */}
      {lightboxState && (
        <LightboxModal
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onNavigate={(index) =>
            setLightboxState((prev) => (prev ? { ...prev, index } : null))
          }
          isOwner={true}
          onTogglePublic={handleToggleItemPublic}
        />
      )}

      <MobileBottomBar
        shareUrl={
          activeAlbum && typeof window !== "undefined"
            ? `${window.location.origin}/share/${activeAlbum.share_id}`
            : undefined
        }
        shareTitle={activeAlbum ? activeAlbum.name : "RawPeak Vault"}
      />
    </div>
  );
}
