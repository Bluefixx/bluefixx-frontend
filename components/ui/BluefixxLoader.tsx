"use client";

import React from "react";

interface BluefixxLoaderProps {
  /** Optional accessible/caption label (visually subtle if provided). */
  label?: string;
  /** Center full-screen (used in layout auth guards). */
  fullScreen?: boolean;
  /** Size preset. */
  size?: "sm" | "md" | "lg";
  /** Remove default vertical padding for tight inline/drawer contexts. */
  compact?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 36,
  md: 48,
  lg: 64,
} as const;

/**
 * Vector paths for the 4 geometric blocks of the official BlueFixx brand mark
 * (matching `public/icons/BFLogoBlue.svg`), normalized to a 64x64 viewBox.
 * Ordered clockwise: Top-Left -> Top-Right -> Bottom-Right -> Bottom-Left.
 */
const BLUEFIXX_LOGO_BLOCKS = [
  {
    id: "tl",
    d: "M 29.29 7.01 Q 30.70 6.50 30.70 8.00 L 30.70 16.70 Q 30.70 18.20 29.59 19.21 L 28.21 20.49 Q 27.10 21.50 25.69 22.00 L 6.61 28.80 Q 5.20 29.30 5.18 27.80 L 5.02 17.30 Q 5.00 15.80 6.41 15.29 Z",
    delay: "0s",
  },
  {
    id: "tr",
    d: "M 33.30 8.00 Q 33.30 6.50 34.71 7.01 L 57.59 15.29 Q 59.00 15.80 58.98 17.30 L 58.81 27.85 Q 58.80 28.80 57.93 29.18 L 57.37 29.42 Q 56.50 29.80 55.61 29.47 L 34.70 21.63 Q 33.30 21.10 33.30 19.60 Z",
    delay: "0.14s",
  },
  {
    id: "br",
    d: "M 33.30 25.90 Q 33.30 24.40 34.71 24.91 L 57.59 33.19 Q 59.00 33.70 59.00 35.20 L 59.00 45.11 Q 59.00 46.20 58.05 46.73 L 57.45 47.07 Q 56.50 47.60 55.47 47.24 L 48.22 44.70 Q 46.80 44.20 46.80 45.70 L 46.80 51.30 Q 46.80 52.80 45.38 53.29 L 34.72 57.01 Q 33.30 57.50 33.30 56.00 Z",
    delay: "0.28s",
  },
  {
    id: "bl",
    d: "M 25.39 24.91 Q 26.80 24.40 27.89 25.43 L 29.51 26.97 Q 30.60 28.00 30.60 29.50 L 30.60 56.00 Q 30.60 57.50 29.19 56.99 L 6.41 48.71 Q 5.00 48.20 5.00 46.70 L 5.00 33.80 Q 5.00 32.30 6.41 31.79 Z",
    delay: "0.42s",
  },
] as const;

/**
 * Branded BlueFixx loading indicator that animates the official BlueFixx SVG logo mark.
 */
export function BluefixxLoader({
  label,
  fullScreen = false,
  size = "md",
  compact = false,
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
          @keyframes bfx-logo-piece {
            0% {
              stroke-dashoffset: 100;
              stroke-opacity: 0.25;
              fill-opacity: 0;
              transform: scale(0.95);
            }
            32% {
              stroke-dashoffset: 0;
              stroke-opacity: 1;
              fill-opacity: 0.92;
              transform: scale(1);
            }
            62% {
              stroke-dashoffset: 0;
              stroke-opacity: 1;
              fill-opacity: 1;
              transform: scale(1);
            }
            92%, 100% {
              stroke-dashoffset: -100;
              stroke-opacity: 0.2;
              fill-opacity: 0;
              transform: scale(0.95);
            }
          }
          .bfx-logo-block {
            stroke-dasharray: 100;
            transform-box: fill-box;
            transform-origin: center;
            animation: bfx-logo-piece 2s ease-in-out infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .bfx-logo-block {
              animation: none;
              stroke-dashoffset: 0;
              fill-opacity: 0.9;
              stroke-opacity: 1;
            }
          }
        `}</style>

        {/* Subtle ghost silhouette so the BlueFixx emblem remains recognizable throughout the cycle */}
        <g aria-hidden="true">
          {BLUEFIXX_LOGO_BLOCKS.map((block) => (
            <path
              key={`${block.id}-base`}
              d={block.d}
              fill="#074292"
              fillOpacity={0.12}
            />
          ))}
        </g>

        {/* Animated clockwise draw & fill of the BlueFixx logo blocks */}
        <g aria-hidden="true">
          {BLUEFIXX_LOGO_BLOCKS.map((block) => (
            <path
              key={block.id}
              d={block.d}
              pathLength={100}
              fill="#043270"
              stroke="#001B40"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="bfx-logo-block"
              style={{ animationDelay: block.delay }}
            />
          ))}
        </g>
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
    <div
      className={
        compact
          ? "w-full flex items-center justify-center"
          : "w-full flex items-center justify-center py-8 px-4"
      }
    >
      {content}
    </div>
  );
}

export default BluefixxLoader;
