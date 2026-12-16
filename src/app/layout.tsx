import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { MountainParallaxBackground } from "@/components/MountainParallaxBackground";

export const metadata: Metadata = {
  title: "RawPeak Vault — 100% Lossless Photo & Video Cloud",
  description:
    "Store, preview, and share original-quality photos (JPG, PNG, WEBP, HEIC, RAW) and videos (MP4, MOV, MKV) with zero compression and EXIF preserved.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "RawPeak Vault",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e0f2fe" },
    { media: "(prefers-color-scheme: dark)", color: "#040914" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="font-sans min-h-screen text-slate-900 dark:text-slate-100 relative overflow-x-hidden pb-[env(safe-area-inset-bottom)]">
        <ThemeProvider>
          <ToastProvider>
            <MountainParallaxBackground />
            <div className="relative z-10 min-h-screen flex flex-col">
              {children}
            </div>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
