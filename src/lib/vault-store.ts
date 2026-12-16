import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import { createReadStream, existsSync, statSync } from "node:fs";
import type { Readable } from "node:stream";
import { getS3ConfigStatus, getSupabaseConfigStatus } from "./env";
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteStorageObject,
  getObjectStream,
} from "./s3";
import {
  deleteDriveFile,
  fetchDriveMediaResponse,
} from "./google-drive";
import { createAdminSupabaseClient } from "./supabase/server";
import type { AlbumRecord, MediaItemRecord, MediaItemWithUrls } from "@/types/media";

const LOCAL_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), ".vault-data")
  : path.join(process.cwd(), ".vault-data");
const LOCAL_FILES_DIR = path.join(LOCAL_ROOT, "files");
const LOCAL_DB_PATH = path.join(LOCAL_ROOT, "db.json");

interface LocalDbShape {
  albums: AlbumRecord[];
  media_items: MediaItemRecord[];
}

export function isCloudConfigured(): boolean {
  return getSupabaseConfigStatus().configured && getS3ConfigStatus().configured;
}

function resolveSafeLocalPath(storageKey: string): string {
  const normalized = storageKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const full = path.resolve(LOCAL_FILES_DIR, normalized);
  const base = path.resolve(LOCAL_FILES_DIR);
  if (!full.startsWith(base + path.sep) && full !== base) {
    throw new Error("Invalid storage key path");
  }
  return full;
}

async function readLocalDb(): Promise<LocalDbShape> {
  await fs.mkdir(LOCAL_FILES_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDbShape>;
    return {
      albums: Array.isArray(parsed.albums) ? parsed.albums : [],
      media_items: Array.isArray(parsed.media_items) ? parsed.media_items : [],
    };
  } catch {
    return { albums: [], media_items: [] };
  }
}

async function writeLocalDb(db: LocalDbShape): Promise<void> {
  await fs.mkdir(LOCAL_ROOT, { recursive: true });
  const tmpPath = `${LOCAL_DB_PATH}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmpPath, LOCAL_DB_PATH);
}

export async function writeLocalStorageFile(
  storageKey: string,
  buffer: Buffer
): Promise<void> {
  const fullPath = resolveSafeLocalPath(storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

export function getLocalStorageFileInfo(storageKey: string): {
  fullPath: string;
  size: number;
} | null {
  const fullPath = resolveSafeLocalPath(storageKey);
  if (!existsSync(fullPath)) return null;
  const st = statSync(fullPath);
  if (!st.isFile()) return null;
  return { fullPath, size: st.size };
}

export function createLocalFileReadStream(
  storageKey: string,
  range?: { start: number; end: number }
): Readable {
  const fullPath = resolveSafeLocalPath(storageKey);
  return createReadStream(fullPath, range);
}

export async function createStorageUploadTarget(params: {
  key: string;
  contentType: string;
}): Promise<string> {
  if (getS3ConfigStatus().configured) {
    return createPresignedUploadUrl({
      key: params.key,
      contentType: params.contentType,
      expiresInSeconds: 3600,
    });
  }
  return `/api/local-storage/upload?key=${encodeURIComponent(params.key)}`;
}

export async function getStorageDownloadUrl(params: {
  key: string;
  downloadFilename?: string;
  contentType?: string;
}): Promise<string> {
  if (params.key.startsWith("gdrive:")) {
    const fileId = params.key.slice("gdrive:".length);
    const query = new URLSearchParams({
      fileId,
      contentType: params.contentType || "application/octet-stream",
    });
    if (params.downloadFilename) {
      query.set("download", params.downloadFilename);
    }
    return `/api/google-drive/file?${query.toString()}`;
  }

  if (getS3ConfigStatus().configured) {
    return createPresignedDownloadUrl({
      key: params.key,
      downloadFilename: params.downloadFilename,
      contentType: params.contentType,
      expiresInSeconds: 3600,
    });
  }

  const query = new URLSearchParams({
    key: params.key,
    contentType: params.contentType || "application/octet-stream",
  });
  if (params.downloadFilename) {
    query.set("download", params.downloadFilename);
  }
  return `/api/local-storage/file?${query.toString()}`;
}

export async function getStorageObjectReadable(
  key: string
): Promise<Readable | null> {
  if (key.startsWith("gdrive:")) {
    const fileId = key.slice("gdrive:".length);
    const res = await fetchDriveMediaResponse({ fileId });
    if (!res.ok || !res.body) return null;
    const { Readable: NodeReadable } = await import("node:stream");
    return NodeReadable.fromWeb(
      res.body as unknown as import("node:stream/web").ReadableStream
    );
  }

  if (getS3ConfigStatus().configured) {
    const obj = await getObjectStream(key);
    if (!obj.Body) return null;
    if ("pipe" in obj.Body && typeof obj.Body.pipe === "function") {
      return obj.Body as Readable;
    }
    const { Readable: NodeReadable } = await import("node:stream");
    return NodeReadable.fromWeb(
      obj.Body.transformToWebStream() as unknown as import("node:stream/web").ReadableStream
    );
  }

  const info = getLocalStorageFileInfo(key);
  if (!info) return null;
  return createLocalFileReadStream(key);
}

export async function removeStorageKey(key: string): Promise<void> {
  if (key.startsWith("gdrive:")) {
    await deleteDriveFile(key.slice("gdrive:".length));
    return;
  }

  if (getS3ConfigStatus().configured) {
    await deleteStorageObject(key);
    return;
  }
  try {
    const fullPath = resolveSafeLocalPath(key);
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing local file
  }
}

export async function hydrateMediaRecord(
  item: MediaItemRecord
): Promise<MediaItemWithUrls> {
  const [thumbnailUrl, originalUrl, downloadUrl] = await Promise.all([
    item.thumbnail_key
      ? getStorageDownloadUrl({
          key: item.thumbnail_key,
          contentType: "image/webp",
        })
      : Promise.resolve(null),
    getStorageDownloadUrl({
      key: item.storage_key,
      contentType: item.mime_type,
    }),
    getStorageDownloadUrl({
      key: item.storage_key,
      downloadFilename: item.original_filename,
      contentType: item.mime_type,
    }),
  ]);

  return {
    ...item,
    thumbnailUrl,
    originalUrl,
    downloadUrl,
  };
}

export async function hydrateMediaRecords(
  items: MediaItemRecord[]
): Promise<MediaItemWithUrls[]> {
  return Promise.all(items.map(hydrateMediaRecord));
}

// --- Metadata Operations (Supabase when configured, local JSON store otherwise) ---

export async function listAlbums(): Promise<AlbumRecord[]> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const [{ data: albums, error }, { data: items }] = await Promise.all([
      supa.from("albums").select("*").order("created_at", { ascending: false }),
      supa.from("media_items").select("album_id, size_bytes"),
    ]);
    if (error) throw new Error(error.message);

    const stats = new Map<string, { count: number; bytes: number }>();
    for (const row of items ?? []) {
      if (!row.album_id) continue;
      const prev = stats.get(row.album_id) ?? { count: 0, bytes: 0 };
      stats.set(row.album_id, {
        count: prev.count + 1,
        bytes: prev.bytes + Number(row.size_bytes || 0),
      });
    }

    return ((albums ?? []) as AlbumRecord[]).map((album) => {
      const s = stats.get(album.id) ?? { count: 0, bytes: 0 };
      return { ...album, item_count: s.count, total_bytes: s.bytes };
    });
  }

  const db = await readLocalDb();
  return [...db.albums]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((album) => {
      const albumItems = db.media_items.filter((m) => m.album_id === album.id);
      return {
        ...album,
        item_count: albumItems.length,
        total_bytes: albumItems.reduce((s, i) => s + Number(i.size_bytes || 0), 0),
      };
    });
}

export async function createAlbumRecord(input: {
  name: string;
  description: string | null;
  shareId: string;
}): Promise<AlbumRecord> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data, error } = await supa
      .from("albums")
      .insert({
        name: input.name,
        description: input.description,
        share_id: input.shareId,
        is_public: true,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Failed to create album");
    return { ...(data as AlbumRecord), item_count: 0, total_bytes: 0 };
  }

  const now = new Date().toISOString();
  const album: AlbumRecord = {
    id: crypto.randomUUID(),
    owner_id: "public-vault",
    name: input.name,
    description: input.description,
    share_id: input.shareId,
    is_public: true,
    created_at: now,
    updated_at: now,
    item_count: 0,
    total_bytes: 0,
  };
  const db = await readLocalDb();
  db.albums.unshift(album);
  await writeLocalDb(db);
  return album;
}

export async function updateAlbumRecord(
  id: string,
  updates: { is_public?: boolean; name?: string; description?: string | null }
): Promise<AlbumRecord | null> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data, error } = await supa
      .from("albums")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) return null;
    return data as AlbumRecord;
  }

  const db = await readLocalDb();
  const idx = db.albums.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  db.albums[idx] = {
    ...db.albums[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };
  await writeLocalDb(db);
  return db.albums[idx];
}

export async function deleteAlbumRecord(id: string): Promise<boolean> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { error } = await supa.from("albums").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  const db = await readLocalDb();
  db.albums = db.albums.filter((a) => a.id !== id);
  db.media_items = db.media_items.map((m) =>
    m.album_id === id ? { ...m, album_id: null } : m
  );
  await writeLocalDb(db);
  return true;
}

export async function listMediaRecords(albumId?: string | null): Promise<MediaItemRecord[]> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    let query = supa
      .from("media_items")
      .select("*")
      .order("created_at", { ascending: false });

    if (albumId === "unassigned") {
      query = query.is("album_id", null);
    } else if (albumId && albumId !== "all") {
      query = query.eq("album_id", albumId);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as MediaItemRecord[];
  }

  const db = await readLocalDb();
  let items = [...db.media_items].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  if (albumId === "unassigned") {
    items = items.filter((m) => !m.album_id);
  } else if (albumId && albumId !== "all") {
    items = items.filter((m) => m.album_id === albumId);
  }
  return items;
}

export async function createMediaRecord(
  input: Omit<MediaItemRecord, "id" | "owner_id" | "created_at">
): Promise<MediaItemRecord> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data, error } = await supa
      .from("media_items")
      .insert(input)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Failed to save media");
    return data as MediaItemRecord;
  }

  const record: MediaItemRecord = {
    ...input,
    id: crypto.randomUUID(),
    owner_id: "public-vault",
    created_at: new Date().toISOString(),
  };
  const db = await readLocalDb();
  db.media_items.unshift(record);
  await writeLocalDb(db);
  return record;
}

export async function getMediaRecordById(id: string): Promise<MediaItemRecord | null> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data } = await supa
      .from("media_items")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data as MediaItemRecord | null) ?? null;
  }

  const db = await readLocalDb();
  return db.media_items.find((m) => m.id === id) ?? null;
}

export async function updateMediaRecord(
  id: string,
  updates: { is_public?: boolean; album_id?: string | null; original_filename?: string }
): Promise<MediaItemRecord | null> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data, error } = await supa
      .from("media_items")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) return null;
    return data as MediaItemRecord;
  }

  const db = await readLocalDb();
  const idx = db.media_items.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  db.media_items[idx] = { ...db.media_items[idx], ...updates };
  await writeLocalDb(db);
  return db.media_items[idx];
}

export async function deleteMediaRecord(id: string): Promise<MediaItemRecord | null> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data: existing } = await supa
      .from("media_items")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return null;
    const { error } = await supa.from("media_items").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return existing as MediaItemRecord;
  }

  const db = await readLocalDb();
  const existing = db.media_items.find((m) => m.id === id) ?? null;
  if (!existing) return null;
  db.media_items = db.media_items.filter((m) => m.id !== id);
  await writeLocalDb(db);
  return existing;
}

export async function getAlbumWithItemsById(
  albumId: string
): Promise<{ album: AlbumRecord; items: MediaItemRecord[] } | null> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data: album } = await supa
      .from("albums")
      .select("*")
      .eq("id", albumId)
      .maybeSingle();
    if (!album) return null;
    const { data: items } = await supa
      .from("media_items")
      .select("*")
      .eq("album_id", albumId)
      .order("created_at", { ascending: true });
    return {
      album: album as AlbumRecord,
      items: (items ?? []) as MediaItemRecord[],
    };
  }

  const db = await readLocalDb();
  const album = db.albums.find((a) => a.id === albumId);
  if (!album) return null;
  const items = db.media_items
    .filter((m) => m.album_id === albumId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { album, items };
}

export async function resolvePublicShare(shareId: string): Promise<
  | { kind: "album"; album: AlbumRecord; items: MediaItemRecord[] }
  | { kind: "media"; item: MediaItemRecord }
  | null
> {
  const supa = createAdminSupabaseClient();
  if (supa) {
    const { data: albumRows } = await supa.rpc("get_public_album_by_share_id", {
      p_share_id: shareId,
    });
    const album = Array.isArray(albumRows)
      ? (albumRows[0] as AlbumRecord | undefined)
      : undefined;

    if (album) {
      const { data: itemRows } = await supa.rpc("get_public_album_items", {
        p_album_share_id: shareId,
      });
      return {
        kind: "album",
        album,
        items: Array.isArray(itemRows) ? (itemRows as MediaItemRecord[]) : [],
      };
    }

    const { data: mediaRows } = await supa.rpc("get_public_media_by_share_id", {
      p_share_id: shareId,
    });
    const item = Array.isArray(mediaRows)
      ? (mediaRows[0] as MediaItemRecord | undefined)
      : undefined;
    if (item) {
      return { kind: "media", item };
    }
    return null;
  }

  const db = await readLocalDb();
  const album = db.albums.find((a) => a.share_id === shareId && a.is_public);
  if (album) {
    const items = db.media_items
      .filter((m) => m.album_id === album.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { kind: "album", album, items };
  }

  const media = db.media_items.find((m) => {
    if (m.share_id !== shareId) return false;
    if (m.is_public) return true;
    const parent = m.album_id
      ? db.albums.find((a) => a.id === m.album_id)
      : undefined;
    return Boolean(parent?.is_public);
  });

  if (media) {
    return { kind: "media", item: media };
  }
  return null;
}
