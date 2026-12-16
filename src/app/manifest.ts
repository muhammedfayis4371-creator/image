import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RawPeak Vault — 100% Lossless Media",
    short_name: "RawPeak",
    description:
      "Upload, view, and share original-quality photos (JPG, PNG, WEBP, HEIC, RAW) and videos (MP4, MOV, MKV) with zero compression.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#040914",
    theme_color: "#0b162c",
    categories: ["photography", "utilities", "productivity"],
    icons: [
      {
        src: "/icon?size=192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon?size=512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
