"use client";

import React from "react";
import Link from "next/link";
import { Mountain, Sun, Moon, ShieldCheck, Share2 } from "lucide-react";
import { shareOrCopyUrl } from "@/lib/share-utils";
import { useTheme } from "./ThemeProvider";
import { useToast } from "./ToastProvider";

export function Navbar({ showCopyVaultLink = true }: { showCopyVaultLink?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();

  const handleCopyCurrentUrl = async () => {
    try {
      const outcome = await shareOrCopyUrl({
        title: "RawPeak Vault",
        text: "Upload & download 100% lossless photos and videos",
        url: window.location.href,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Link copied",
          description: "Anyone with this link can upload and download originals.",
        });
      }
    } catch {
      pushToast({ kind: "error", title: "Could not share link" });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/60 dark:border-slate-800/70 bg-white/65 dark:bg-slate-950/60 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-sky-500/25 group-hover:scale-105 transition-transform">
            <Mountain className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-slate-900 dark:text-white text-base">
                RawPeak Vault
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <ShieldCheck className="w-3 h-3" />
                100% Lossless
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none mt-0.5 hidden sm:block">
              Anyone with link can upload &amp; download originals
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          {showCopyVaultLink && (
            <button
              type="button"
              onClick={() => void handleCopyCurrentUrl()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-sm shadow-sky-600/25 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share Link</span>
            </button>
          )}

          <button
            onClick={toggleTheme}
            type="button"
            className="p-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
