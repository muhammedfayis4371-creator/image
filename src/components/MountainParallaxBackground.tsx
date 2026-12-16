"use client";

import React, { useEffect, useRef } from "react";

const STARS = [
  { x: 6, y: 11, s: 1.8, d: "0s" },
  { x: 14, y: 24, s: 1.4, d: "1.1s" },
  { x: 22, y: 8, s: 2.2, d: "0.6s" },
  { x: 31, y: 18, s: 1.3, d: "2.1s" },
  { x: 38, y: 6, s: 1.9, d: "1.5s" },
  { x: 47, y: 15, s: 1.5, d: "0.3s" },
  { x: 54, y: 9, s: 2.4, d: "2.6s" },
  { x: 63, y: 22, s: 1.6, d: "1.8s" },
  { x: 71, y: 7, s: 2.0, d: "0.9s" },
  { x: 79, y: 17, s: 1.4, d: "2.9s" },
  { x: 86, y: 10, s: 2.1, d: "0.4s" },
  { x: 93, y: 21, s: 1.6, d: "1.7s" },
  { x: 18, y: 31, s: 1.2, d: "2.4s" },
  { x: 67, y: 29, s: 1.4, d: "1.2s" },
  { x: 82, y: 33, s: 1.5, d: "3.1s" },
];

/**
 * Animated multi-layer parallax mountain landscape background.
 * Uses requestAnimationFrame + direct GPU transforms so scrolling stays 60fps
 * without triggering React re-renders.
 */
export function MountainParallaxBackground() {
  const skyOrbRef = useRef<HTMLDivElement>(null);
  const farPeaksRef = useRef<HTMLDivElement>(null);
  const midRidgeRef = useRef<HTMLDivElement>(null);
  const mistRef = useRef<HTMLDivElement>(null);
  const foreRidgeRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    let currentScroll = window.scrollY;
    let targetScroll = window.scrollY;
    let mouseX = 0;
    let mouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;

    const handleScroll = () => {
      targetScroll = window.scrollY;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      mouseX = nx;
      mouseY = ny;
    };

    const tick = () => {
      // Smooth damped interpolation for silky scrolling parallax
      currentScroll += (targetScroll - currentScroll) * 0.12;
      currentMouseX += (mouseX - currentMouseX) * 0.06;
      currentMouseY += (mouseY - currentMouseY) * 0.06;

      const clampedScroll = Math.min(currentScroll, 2400);

      if (skyOrbRef.current) {
        skyOrbRef.current.style.transform = `translate3d(${
          currentMouseX * -14
        }px, ${clampedScroll * 0.04 + currentMouseY * -10}px, 0)`;
      }
      if (farPeaksRef.current) {
        farPeaksRef.current.style.transform = `translate3d(${
          currentMouseX * -18
        }px, ${clampedScroll * -0.055}px, 0) scale(1.04)`;
      }
      if (midRidgeRef.current) {
        midRidgeRef.current.style.transform = `translate3d(${
          currentMouseX * -28
        }px, ${clampedScroll * -0.11}px, 0) scale(1.06)`;
      }
      if (mistRef.current) {
        mistRef.current.style.transform = `translate3d(${
          currentMouseX * -34
        }px, ${clampedScroll * -0.14}px, 0)`;
      }
      if (foreRidgeRef.current) {
        foreRidgeRef.current.style.transform = `translate3d(${
          currentMouseX * -42
        }px, ${clampedScroll * -0.18}px, 0) scale(1.08)`;
      }

      if (progressBarRef.current) {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const pct =
          docHeight > 0
            ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100))
            : 0;
        progressBarRef.current.style.width = `${pct}%`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      {/* Top Scroll Altitude Progress Line */}
      <div className="fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none bg-transparent">
        <div
          ref={progressBarRef}
          className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-[width] duration-75"
          style={{ width: "0%" }}
        />
      </div>

      {/* Fixed Parallax Mountain Scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      >
        {/* Atmospheric Sky Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-sky-100 via-indigo-50/90 to-amber-50/70 dark:from-[#040914] dark:via-[#0b162c] dark:to-[#11223a] transition-colors duration-700" />

        {/* Subtle Aurora Borealis (Dark) / Sunlit Alpenglow (Light) */}
        <div className="absolute -top-24 left-1/4 w-[65vw] h-[42vh] rounded-full blur-3xl animate-aurora bg-gradient-to-r from-amber-300/35 via-rose-200/25 to-sky-300/30 dark:from-emerald-500/15 dark:via-cyan-400/15 dark:to-indigo-500/20" />

        {/* Twinkling Stars (Visible in Dark Mode) */}
        <div className="absolute inset-0 opacity-0 dark:opacity-100 transition-opacity duration-700">
          {STARS.map((star, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-white animate-twinkle"
              style={{
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: `${star.s}px`,
                height: `${star.s}px`,
                animationDelay: star.d,
                boxShadow: "0 0 8px rgba(186, 230, 253, 0.8)",
              }}
            />
          ))}
        </div>

        {/* Celestial Sun / Moon Orb */}
        <div
          ref={skyOrbRef}
          className="absolute top-[10%] right-[14%] will-change-transform"
        >
          <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-amber-200 via-orange-200 to-rose-200 dark:from-sky-100 dark:via-slate-200 dark:to-indigo-300 opacity-85 dark:opacity-75 shadow-[0_0_90px_rgba(251,191,36,0.45)] dark:shadow-[0_0_80px_rgba(125,211,252,0.28)] animate-float-slow" />
        </div>

        {/* Drifting High Clouds */}
        <div className="absolute top-[16%] left-[8%] w-64 h-16 rounded-full bg-white/55 dark:bg-sky-200/5 blur-2xl animate-float-slow" />
        <div
          className="absolute top-[24%] right-[24%] w-80 h-20 rounded-full bg-white/45 dark:bg-cyan-300/5 blur-2xl animate-drift-mist"
          style={{ animationDelay: "-7s" }}
        />

        {/* Layer 1: Distant High Alpine Peaks */}
        <div
          ref={farPeaksRef}
          className="absolute inset-x-0 bottom-[-14vh] h-[68vh] will-change-transform"
        >
          <svg
            viewBox="0 0 1440 500"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="farMountainLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id="farMountainDark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <path
              d="M0,360 L120,250 L215,310 L360,150 L490,280 L640,115 L790,260 L920,165 L1075,275 L1220,130 L1350,245 L1440,190 L1440,500 L0,500 Z"
              className="fill-[url(#farMountainLight)] dark:fill-[url(#farMountainDark)] transition-all duration-700"
            />
            {/* Subtle snow ridge caps */}
            <path
              d="M360,150 L412,202 L380,206 L360,188 L334,205 L315,198 Z M640,115 L698,173 L666,178 L640,154 L610,174 L588,168 Z M1220,130 L1275,184 L1242,188 L1220,168 L1190,185 L1170,179 Z"
              className="fill-white/75 dark:fill-sky-100/20"
            />
          </svg>
        </div>

        {/* Layer 2: Mid-Range Glacier Ridges */}
        <div
          ref={midRidgeRef}
          className="absolute inset-x-0 bottom-[-16vh] h-[56vh] will-change-transform"
        >
          <svg
            viewBox="0 0 1440 440"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="midMountainLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#64748b" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="midMountainDark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#162a47" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#091324" stopOpacity="0.98" />
              </linearGradient>
            </defs>
            <path
              d="M0,330 L95,270 L210,320 L310,210 L440,295 L575,195 L710,305 L860,175 L1010,290 L1145,215 L1290,300 L1440,225 L1440,440 L0,440 Z"
              className="fill-[url(#midMountainLight)] dark:fill-[url(#midMountainDark)] transition-all duration-700"
            />
          </svg>
        </div>

        {/* Layer 3: Animated Drifting Alpine Mist */}
        <div
          ref={mistRef}
          className="absolute inset-x-[-10%] bottom-[8vh] h-[24vh] will-change-transform"
        >
          <div className="w-full h-full animate-drift-mist bg-gradient-to-t from-white/55 via-sky-100/35 to-transparent dark:from-cyan-950/35 dark:via-sky-900/15 dark:to-transparent blur-2xl" />
        </div>

        {/* Layer 4: Foreground Foothills & Pine Ridge Silhouette */}
        <div
          ref={foreRidgeRef}
          className="absolute inset-x-0 bottom-[-18vh] h-[42vh] will-change-transform"
        >
          <svg
            viewBox="0 0 1440 360"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="foreMountainLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#334155" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#1e293b" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="foreMountainDark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0b1729" stopOpacity="0.97" />
                <stop offset="100%" stopColor="#030712" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path
              d="M0,215 L85,180 L145,220 L250,150 L330,215 L455,175 L540,235 L665,160 L785,225 L915,155 L1045,230 L1185,165 L1315,215 L1440,170 L1440,360 L0,360 Z"
              className="fill-[url(#foreMountainLight)] dark:fill-[url(#foreMountainDark)] transition-all duration-700"
            />
          </svg>
        </div>

        {/* Subtle bottom vignette so footer / scrolled content remains crisp */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/20 dark:from-black/50 to-transparent" />
      </div>
    </>
  );
}
