import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getGoogleDriveEnvConfig } from "./env";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_FILE_PATH = path.join(
  process.env.VERCEL ? os.tmpdir() : process.cwd(),
  ".vault-data",
  "google-drive-token.json"
);

interface SavedDriveToken {
  refresh_token: string;
  email?: string;
  folder_id?: string;
  connected_at: string;
}

let cachedToken: { token: string; expiresAt: number } | null = null;
const cachedSubfolders = new Map<string, string>();

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function readSavedToken(): Promise<SavedDriveToken | null> {
  try {
    const raw = await fs.readFile(TOKEN_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as SavedDriveToken;
    return parsed?.refresh_token ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveDriveOAuthToken(data: SavedDriveToken): Promise<void> {
  await fs.mkdir(path.dirname(TOKEN_FILE_PATH), { recursive: true });
  await fs.writeFile(TOKEN_FILE_PATH, JSON.stringify(data, null, 2), "utf8");
  cachedToken = null;
  cachedSubfolders.clear();
}

export async function clearDriveOAuthToken(): Promise<void> {
  cachedToken = null;
  cachedSubfolders.clear();
  try {
    await fs.unlink(TOKEN_FILE_PATH);
  } catch {
    // Ignore if absent
  }
}

export async function getGoogleDriveStatus(): Promise<{
  configured: boolean;
  mode: "oauth" | "service_account" | "none";
  canConnectOAuth: boolean;
  connectedEmail?: string;
  folderId?: string;
}> {
  const env = getGoogleDriveEnvConfig();
  const saved = await readSavedToken();

  if (env.hasOAuthClient && (env.refreshToken || saved?.refresh_token)) {
    return {
      configured: true,
      mode: "oauth",
      canConnectOAuth: true,
      connectedEmail: saved?.email,
      folderId: env.folderId || saved?.folder_id,
    };
  }

  if (env.hasServiceAccount) {
    return {
      configured: true,
      mode: "service_account",
      canConnectOAuth: env.hasOAuthClient,
      folderId: env.folderId || undefined,
    };
  }

  return {
    configured: false,
    mode: "none",
    canConnectOAuth: env.hasOAuthClient,
  };
}

export function buildGoogleOAuthUrl(params: {
  redirectUri: string;
  state: string;
}): string {
  const env = getGoogleDriveEnvConfig();
  if (!env.hasOAuthClient) {
    throw new Error(
      "GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET must be set in .env.local"
    );
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", `${DRIVE_SCOPE} https://www.googleapis.com/auth/userinfo.email`);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeGoogleOAuthCode(params: {
  code: string;
  redirectUri: string;
}): Promise<{ refreshToken: string; accessToken: string; email?: string }> {
  const env = getGoogleDriveEnvConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: env.clientId,
      client_secret: env.clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || "OAuth exchange failed");
  }

  let email: string | undefined;
  try {
    const infoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${json.access_token}` },
    });
    if (infoRes.ok) {
      const info = await infoRes.json();
      email = info.email;
    }
  } catch {
    // Non-fatal
  }

  const refreshToken = json.refresh_token as string | undefined;
  if (!refreshToken) {
    throw new Error(
      "Google did not return a refresh_token. Revoke previous access or retry with prompt=consent."
    );
  }

  return {
    refreshToken,
    accessToken: json.access_token as string,
    email,
  };
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }

  const env = getGoogleDriveEnvConfig();
  const saved = await readSavedToken();
  const refreshToken = env.refreshToken || saved?.refresh_token;

  if (env.hasOAuthClient && refreshToken) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.clientId,
        client_secret: env.clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.access_token) {
      throw new Error(
        json.error_description || "Failed to refresh Google Drive access token"
      );
    }

    cachedToken = {
      token: json.access_token,
      expiresAt: Date.now() + Number(json.expires_in || 3500) * 1000,
    };
    return cachedToken.token;
  }

  if (env.hasServiceAccount) {
    let clientEmail = env.clientEmail;
    let privateKey = env.privateKey;
    if (env.serviceAccountJson) {
      const parsed = JSON.parse(env.serviceAccountJson);
      clientEmail = parsed.client_email;
      privateKey = parsed.private_key;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const payload = base64UrlEncode(
      JSON.stringify({
        iss: clientEmail,
        scope: "https://www.googleapis.com/auth/drive",
        aud: "https://oauth2.googleapis.com/token",
        exp: nowSec + 3600,
        iat: nowSec,
      })
    );

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${payload}`);
    const signature = base64UrlEncode(signer.sign(privateKey));
    const assertion = `${header}.${payload}.${signature}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.access_token) {
      throw new Error(
        json.error_description || "Failed to authenticate Google Service Account"
      );
    }

    cachedToken = {
      token: json.access_token,
      expiresAt: Date.now() + Number(json.expires_in || 3500) * 1000,
    };
    return cachedToken.token;
  }

  throw new Error("Google Drive is not configured");
}

async function findOrCreateFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const cacheKey = `${parentId || "root"}:${name}`;
  const cached = cachedSubfolders.get(cacheKey);
  if (cached) return cached;

  const qParts = [
    `name = '${name.replace(/'/g, "\\'")}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${parentId}' in parents`);
  }

  const searchUrl = new URL("https://www.googleapis.com/drive/v3/files");
  searchUrl.searchParams.set("q", qParts.join(" and "));
  searchUrl.searchParams.set("fields", "files(id, name)");
  searchUrl.searchParams.set("supportsAllDrives", "true");
  searchUrl.searchParams.set("includeItemsFromAllDrives", "true");

  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const existing = searchData.files?.[0]?.id;
    if (existing) {
      cachedSubfolders.set(cacheKey, existing);
      return existing;
    }
  }

  const createRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?supportsAllDrives=true",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        mimeType: "application/vnd.google-apps.folder",
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  );

  const created = await createRes.json();
  if (!createRes.ok || !created.id) {
    throw new Error(created.error?.message || `Failed to create Drive folder ${name}`);
  }

  cachedSubfolders.set(cacheKey, created.id);
  return created.id as string;
}

async function getTargetDriveFolder(
  token: string,
  kind: "originals" | "thumbnails"
): Promise<string> {
  const env = getGoogleDriveEnvConfig();
  const saved = await readSavedToken();
  const rootFolderId =
    env.folderId ||
    saved?.folder_id ||
    (await findOrCreateFolder(token, "RawPeak Vault"));

  return findOrCreateFolder(token, kind, rootFolderId);
}

/**
 * Starts a Google Drive resumable upload session so the untouched file can
 * stream directly into Google Drive with zero compression.
 */
export async function createDriveResumableSession(params: {
  filename: string;
  mimeType: string;
  sizeBytes?: number;
  kind: "originals" | "thumbnails";
  origin?: string;
}): Promise<string> {
  const token = await getAccessToken();
  const folderId = await getTargetDriveFolder(token, params.kind);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json; charset=UTF-8",
    "X-Upload-Content-Type": params.mimeType || "application/octet-stream",
  };
  if (typeof params.sizeBytes === "number" && params.sizeBytes >= 0) {
    headers["X-Upload-Content-Length"] = String(params.sizeBytes);
  }
  if (params.origin) {
    headers["Origin"] = params.origin;
  }

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true",
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: params.filename,
        parents: [folderId],
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Google Drive upload init failed (${res.status}): ${errText}`);
  }

  const sessionUri = res.headers.get("location");
  if (!sessionUri) {
    throw new Error("Google Drive did not return a resumable upload URI");
  }

  return sessionUri;
}

/**
 * Server-side upload fallback into a Google Drive resumable session URI
 * (used automatically if direct browser-to-Drive PUT hits CORS/network blocks).
 */
export async function forwardStreamToDriveSession(params: {
  sessionUri: string;
  body: ArrayBuffer;
  contentType: string;
}): Promise<{ id: string }> {
  const res = await fetch(params.sessionUri, {
    method: "PUT",
    headers: {
      "Content-Type": params.contentType || "application/octet-stream",
      "Content-Length": String(params.body.byteLength),
    },
    body: params.body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Drive upload failed (${res.status}): ${text}`);
  }

  const json = await res.json();
  if (!json.id) {
    throw new Error("Google Drive upload succeeded without returning file id");
  }
  return { id: json.id as string };
}

export async function fetchDriveMediaResponse(params: {
  fileId: string;
  rangeHeader?: string | null;
}): Promise<Response> {
  const token = await getAccessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (params.rangeHeader) {
    headers["Range"] = params.rangeHeader;
  }

  return fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      params.fileId
    )}?alt=media&supportsAllDrives=true`,
    { headers }
  );
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = await getAccessToken();
  await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?supportsAllDrives=true`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}
