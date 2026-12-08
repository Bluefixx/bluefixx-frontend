"use client";

import React from "react";

interface BluefixxLoaderProps {
  /** Optional accessible/caption label (visually subtle if provided). */
  label?: string;
  /** Center full-screen (used in layout auth guards). */
  fullScreen?: boolean;
  /** Size preset. */
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: 36,
  md: 48,
  lg: 64,
} as const;

/**
 * Branded BlueFixx loading indicator that animates the BlueFixx mark being drawn.
 */
export function BluefixxLoader({
  label,
  fullScreen = false,
  size = "md",
  className = "",
}: BluefixxLoaderProps) {
  const px = SIZE_MAP[size];

  const content = (
    <div
      role="status"
      aria-label={label || "Loading"}
      className={`flex flex-col items-center justify-center gap-3 select-none ${className}`}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <style>{`
          @keyframes bfx-draw-frame {
            0% { stroke-dashoffset: 220; opacity: 0.35; }
            50% { stroke-dashoffset: 0; opacity: 1; }
            100% { stroke-dashoffset: -220; opacity: 0.35; }
          }
          @keyframes bfx-draw-mark {
            0% { stroke-dashoffset: 140; }
            55% { stroke-dashoffset: 0; }
            100% { stroke-dashoffset: -140; }
          }
          .bfx-loader-frame {
            stroke-dasharray: 220;
            animation: bfx-draw-frame 2s ease-in-out infinite;
          }
          .bfx-loader-mark {
            stroke-dasharray: 140;
            animation: bfx-draw-mark 2s ease-in-out infinite;
          }
        `}</style>

        {/* Soft tinted badge background */}
        <rect x="4" y="4" width="56" height="56" rx="14" fill="#EBF1F7" />

        {/* Animated outer rounded square */}
        <rect
          x="5.5"
          y="5.5"
          width="53"
          height="53"
          rx="12.5"
          stroke="#001B40"
          strokeWidth="3"
          className="bfx-loader-frame"
        />

        {/* Animated BlueFixx "BF" geometric monogram */}
        <path
          d="M20 44V20H29.5C32.8 20 35 21.8 35 24.8C35 27.1 33.6 28.8 31.4 29.4C34.1 29.9 35.8 31.8 35.8 34.5C35.8 37.9 33.3 40 29.5 40H20M20 29.5H29M39 44V20H48M39 31.5H46.5"
          stroke="#074292"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="bfx-loader-mark"
        />
      </svg>

      {label && (
        <span className="font-sans text-xs font-medium text-neutral-400 tracking-wide">
          {label}
        </span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full bg-[#FBFBFC] flex items-center justify-center p-6">
        {content}
      </div>
    );
  }

  return (
    <div className="w-full flex items-center justify-center py-8 px-4">
      {content}
    </div>
  );
}

export default BluefixxLoader;
