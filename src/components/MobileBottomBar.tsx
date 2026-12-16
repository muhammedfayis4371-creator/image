"use client";

import React from "react";
import { UploadCloud, FolderOpen, Images, Share2 } from "lucide-react";
import { shareOrCopyUrl } from "@/lib/share-utils";
import { useToast } from "./ToastProvider";

export function MobileBottomBar({
  shareUrl,
  shareTitle = "RawPeak Vault",
  showAlbumsButton = true,
  onTriggerUpload,
}: {
  shareUrl?: string;
  shareTitle?: string;
  showAlbumsButton?: boolean;
  onTriggerUpload?: () => void;
}) {
  const { pushToast } = useToast();

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleShare = async () => {
    const targetUrl =
      shareUrl || (typeof window !== "undefined" ? window.location.href : "/");
    try {
      const outcome = await shareOrCopyUrl({
        title: shareTitle,
        text: "Upload and download 100% lossless photos & videos",
        url: targetUrl,
      });
      if (outcome === "copied") {
        pushToast({
          kind: "success",
          title: "Link copied",
          description: "Share with anyone to upload & download originals.",
        });
      }
    } catch {
      pushToast({ kind: "error", title: "Could not share link" });
    }
  };

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/70 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-around h-16 px-2">
        <button
          type="button"
          onClick={() => {
            if (onTriggerUpload) {
              onTriggerUpload();
            } else {
              scrollToSection("vault-uploader");
            }
          }}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-sky-600 dark:text-sky-400 active:scale-95 transition-transform"
        >
          <UploadCloud className="w-5 h-5" />
          <span className="text-[10px] font-bold">Upload</span>
        </button>

        {showAlbumsButton && (
          <button
            type="button"
            onClick={() => scrollToSection("vault-albums")}
            className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
          >
            <FolderOpen className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Albums</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => scrollToSection("vault-gallery")}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
        >
          <Images className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Gallery</span>
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl text-emerald-600 dark:text-emerald-400 active:scale-95 transition-transform"
        >
          <Share2 className="w-5 h-5" />
          <span className="text-[10px] font-bold">Share</span>
        </button>
      </div>
    </nav>
  );
}
