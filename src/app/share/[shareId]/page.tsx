import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import {
  hydrateMediaRecord,
  hydrateMediaRecords,
  resolvePublicShare,
} from "@/lib/vault-store";
import { PublicShareView } from "@/components/PublicShareView";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function SharePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  const resolved = await resolvePublicShare(shareId);

  if (resolved?.kind === "album") {
    const hydrated = await hydrateMediaRecords(resolved.items);
    return (
      <PublicShareView
        kind="album"
        shareId={shareId}
        album={resolved.album}
        initialItems={hydrated}
      />
    );
  }

  if (resolved?.kind === "media") {
    const hydrated = await hydrateMediaRecord(resolved.item);
    return (
      <PublicShareView
        kind="media"
        shareId={shareId}
        initialItems={[hydrated]}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-500/15 flex items-center justify-center text-slate-400">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Link Unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This share link does not exist or public access has been disabled.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
          >
            Open RawPeak Vault
          </Link>
        </div>
      </main>
    </div>
  );
}
