import React from "react";
import {
  hydrateMediaRecords,
  isCloudConfigured,
  listAlbums,
  listMediaRecords,
} from "@/lib/vault-store";
import { getGoogleDriveStatus } from "@/lib/google-drive";
import { getS3ConfigStatus } from "@/lib/env";
import { VaultDashboard } from "@/components/VaultDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [albums, rawItems, driveStatus] = await Promise.all([
    listAlbums(),
    listMediaRecords("all"),
    getGoogleDriveStatus(),
  ]);

  const hydratedItems = await hydrateMediaRecords(rawItems);

  return (
    <VaultDashboard
      initialAlbums={albums}
      initialItems={hydratedItems}
      cloudConfigured={isCloudConfigured() || driveStatus.configured}
      driveStatus={driveStatus}
      s3Configured={getS3ConfigStatus().configured}
    />
  );
}
