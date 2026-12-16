"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Cloud,
  CheckCircle2,
  Unplug,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import { useToast } from "./ToastProvider";

export interface DriveConnectionInfo {
  configured: boolean;
  mode: "oauth" | "service_account" | "none";
  canConnectOAuth: boolean;
  connectedEmail?: string;
  folderId?: string;
}

export function GoogleDriveCard({
  initialStatus,
  s3Configured,
}: {
  initialStatus: DriveConnectionInfo;
  s3Configured: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [status, setStatus] = useState<DriveConnectionInfo>(initialStatus);
  const [showGuide, setShowGuide] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  useEffect(() => {
    const driveParam = searchParams.get("drive");
    const driveError = searchParams.get("driveError");
    if (driveParam === "connected") {
      pushToast({
        kind: "success",
        title: "Google Drive connected",
        description:
          "All new uploads will stream 100% uncompressed directly to your Google Drive.",
      });
      router.replace("/");
    } else if (driveError) {
      pushToast({
        kind: "error",
        title: "Google Drive connection failed",
        description: driveError,
      });
      router.replace("/");
    }
  }, [searchParams, pushToast, router]);

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await fetch("/api/auth/google-drive/disconnect", { method: "POST" });
      setStatus((prev) => ({
        ...prev,
        configured: false,
        mode: "none",
        connectedEmail: undefined,
      }));
      pushToast({
        kind: "info",
        title: "Google Drive disconnected",
        description: "Switched back to fallback storage.",
      });
      router.refresh();
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              status.configured
                ? "bg-emerald-500/15 text-emerald-500"
                : "bg-sky-500/15 text-sky-500"
            }`}
          >
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Storage Backend:
              </h2>
              {status.configured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                  <CheckCircle2 className="w-3 h-3" />
                  Google Drive Connected
                  {status.connectedEmail ? ` (${status.connectedEmail})` : ""}
                </span>
              ) : s3Configured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  Cloudflare R2 / S3 Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                  Local Lossless Disk (.vault-data)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {status.configured
                ? "Originals are archived bit-for-bit in your Google Drive (RawPeak Vault/originals) with zero compression."
                : "Connect Google Drive to store unlimited 100% untouched photos & videos directly in your Drive."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {status.configured ? (
            status.mode === "oauth" && (
              <button
                type="button"
                disabled={disconnecting}
                onClick={() => void handleDisconnect()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-rose-500 transition-colors"
              >
                <Unplug className="w-3.5 h-3.5" />
                Disconnect Drive
              </button>
            )
          ) : status.canConnectOAuth ? (
            <a
              href="/api/auth/google-drive"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-400 hover:to-emerald-400 text-white shadow-md shadow-sky-500/20 transition-all"
            >
              <Cloud className="w-3.5 h-3.5" />
              Connect Google Drive
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
            >
              <Cloud className="w-3.5 h-3.5" />
              Setup Google Drive
              {showGuide ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {showGuide && !status.configured && !status.canConnectOAuth && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-2">
          <p className="font-semibold">
            To connect your Google Drive account (takes ~2 minutes):
          </p>
          <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-400">
            <li>
              Open{" "}
              <a
                href="https://console.cloud.google.com/apis/library/drive.googleapis.com"
                target="_blank"
                rel="noreferrer"
                className="text-sky-600 dark:text-sky-400 underline inline-flex items-center gap-0.5"
              >
                Google Cloud Console <ExternalLink className="w-3 h-3" />
              </a>{" "}
              and enable the <strong>Google Drive API</strong>.
            </li>
            <li>
              Create an <strong>OAuth 2.0 Client ID (Web application)</strong>{" "}
              with Authorized redirect URI:{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800">
                http://localhost:3000/api/auth/google-drive/callback
              </code>
            </li>
            <li>
              Copy <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code>, add{" "}
              <code className="font-mono">GOOGLE_DRIVE_CLIENT_ID</code> and{" "}
              <code className="font-mono">GOOGLE_DRIVE_CLIENT_SECRET</code>,
              restart the server, and click <strong>Connect Google Drive</strong>.
            </li>
          </ol>
        </div>
      )}
    </section>
  );
}
