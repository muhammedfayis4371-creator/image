import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Never run Next.js image optimization on lossless originals or thumbnails
    unoptimized: true,
  },
};

export default nextConfig;
