# RawPeak Vault — 100% Lossless Photo & Video Storage

A full-stack Next.js (App Router) application for storing, viewing, and sharing photos (`JPG`, `PNG`, `WEBP`, `HEIC`, `RAW`) and videos (`MP4`, `MOV`, `MKV`) at **100% original quality** with zero compression, resizing, or EXIF stripping. **No login required** — anyone with the link can upload, view, and download originals.

## Storage Backends Supported

1. **Google Drive (OAuth2 or Workspace Service Account)**:
   - Streams untouched files into `RawPeak Vault/originals` and grid thumbnails into `RawPeak Vault/thumbnails` via Drive v3 Resumable Uploads.
   - Supports personal Google Drive via 1-click **Connect Google Drive** OAuth in the UI (`GOOGLE_DRIVE_CLIENT_ID` + `GOOGLE_DRIVE_CLIENT_SECRET`), or Workspace Shared Drives via Service Account.
2. **Cloudflare R2 / AWS S3-Compatible Storage**:
   - Direct browser-to-bucket presigned `PUT` and multipart uploads.
3. **Instant Local Lossless Mode (`.vault-data/`)**:
   - Works out of the box with zero cloud keys configured so you can upload, preview, share, and download ZIPs immediately.

## Connecting Google Drive

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/library/drive.googleapis.com) and enable the **Google Drive API**.
2. Create an **OAuth 2.0 Client ID (Web application)** and add this Authorized redirect URI:
   - `http://localhost:3000/api/auth/google-drive/callback`
3. Copy `.env.example` to `.env.local` and set:
   ```env
   GOOGLE_DRIVE_CLIENT_ID=your-client-id
   GOOGLE_DRIVE_CLIENT_SECRET=your-client-secret
   ```
4. Restart the app, open `http://localhost:3000`, and click **Connect Google Drive**.

## Running Locally

```bash
npm install
npm run dev
```
