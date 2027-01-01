"use client";

import React, { useEffect, useRef, useState } from "react";
import { Home, BarChart3, User } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LiquidGlassTabBarProps {
  /** Labels for the three tabs. */
  labels?: [string, string, string];
  /** Optional Lucide icons for the three tabs. */
  icons?: [
    React.ComponentType<{ className?: string }>,
    React.ComponentType<{ className?: string }>,
    React.ComponentType<{ className?: string }>
  ];
  /** Tab selected on mount (0–2). */
  defaultIndex?: number;
  /** Controlled active tab index (0–2). */
  activeIndex?: number;
  /** Called when a tab is clicked. */
  onChange?: (index: number) => void;
  className?: string;
}

const SPRING_Z = 0.53;
const SPRING_WN = 11.1;
const SPRING_WD = SPRING_WN * Math.sqrt(1 - SPRING_Z * SPRING_Z);
const SPRING_K = SPRING_Z / Math.sqrt(1 - SPRING_Z * SPRING_Z);

/** Damped spring (~14% overshoot, peak ~0.33s) adapted from @floodesign. */
function dampedSpring(t: number) {
  if (t <= 0) return 0;
  return (
    1 -
    Math.exp(-SPRING_Z * SPRING_WN * t) *
      (Math.cos(SPRING_WD * t) + SPRING_K * Math.sin(SPRING_WD * t))
  );
}

const clampIndex = (idx: number) => Math.max(0, Math.min(2, idx));

/**
 * Compact, theme-adaptive Liquid Glass Tab Bar with a damped-spring optical lens,
 * chromatic blue edge dispersion, and crisp Linear/Raycast specular rim highlights.
 */
export function LiquidGlassTabBar({
  labels = ["Home", "Analytics", "Account"],
  icons = [Home, BarChart3, User],
  defaultIndex = 0,
  activeIndex,
  onChange,
  className = "",
}: LiquidGlassTabBarProps) {
  const isControlled = activeIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState(() =>
    clampIndex(defaultIndex)
  );
  const currentIndex = isControlled
    ? clampIndex(activeIndex)
    : internalIndex;

  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<number>(currentIndex);
  const stretchRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(false);

  const paintLens = (pos: number, stretch: number) => {
    const track = trackRef.current;
    const lens = lensRef.current;
    if (!track || !lens) return;
    const innerWidth = track.clientWidth - 12; // 6px horizontal padding each side
    const slotW = innerWidth / 3;
    const lensW = slotW + 10 + Math.abs(stretch) * 18;
    const center = 6 + slotW * (pos + 0.5);
    const left = center - lensW / 2;

    lens.style.width = `${lensW}px`;
    lens.style.transform = `translate3d(${left}px, 0, 0) scaleY(${
      1 + Math.abs(stretch) * 0.055
    })`;
    lens.style.setProperty(
      "--edge-strength",
      String(Math.min(1, 0.38 + Math.abs(stretch) * 0.7))
    );
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const ro = new ResizeObserver(() => {
      paintLens(posRef.current, stretchRef.current);
    });
    ro.observe(track);
    paintLens(posRef.current, 0);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    const target = currentIndex;
    if (!mountedRef.current) {
      mountedRef.current = true;
      posRef.current = target;
      stretchRef.current = 0;
      paintLens(target, 0);
      return;
    }

    const from = posRef.current;
    if (Math.abs(target - from) < 0.001) return;

    cancelAnimationFrame(rafRef.current);
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduce) {
      posRef.current = target;
      stretchRef.current = 0;
      paintLens(target, 0);
      return;
    }

    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const done = t > 1.15;
      const p = done ? 1 : dampedSpring(t);
      const nextPos = from + (target - from) * p;
      // Optical squash/stretch proportional to remaining velocity flare
      const flare = done
        ? 0
        : Math.sin(Math.min(1, t / 0.32) * Math.PI) *
          Math.exp(-t * 3.4) *
          Math.min(1, Math.abs(target - from));

      posRef.current = nextPos;
      stretchRef.current = flare;
      paintLens(nextPos, flare);

      if (!done) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [currentIndex]);

  const handleSelect = (idx: number) => {
    if (!isControlled) {
      setInternalIndex(idx);
    }
    onChange?.(idx);
  };

  return (
    <div
      className={cn(
        "relative inline-flex items-center rounded-full p-[3px]",
        "bg-white/60 dark:bg-[#0a0b10]/[0.82]",
        "border border-black/10 dark:border-white/[0.12]",
        "shadow-[0_18px_50px_-14px_rgba(0,0,0,0.45),0_4px_14px_-4px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.65)]",
        "dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.78),0_6px_20px_-6px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]",
        "backdrop-blur-2xl backdrop-saturate-150",
        className
      )}
    >
      <div
        ref={trackRef}
        role="tablist"
        aria-label="Primary navigation"
        className="relative grid h-[56px] w-[288px] grid-cols-3 items-center px-[6px] sm:w-[324px]"
      >
        {/* Sliding Liquid Glass Optical Lens */}
        <div
          ref={lensRef}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[7px] -top-[7px] left-0 z-10 overflow-hidden rounded-[999px] will-change-transform"
          style={
            {
              "--edge-strength": "0.38",
              backdropFilter: "blur(10px) saturate(1.6)",
              WebkitBackdropFilter: "blur(10px) saturate(1.6)",
              background:
                "linear-gradient(180deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.06) 45%, rgba(255,255,255,0.03) 72%, rgba(255,255,255,0.16) 100%)",
              boxShadow:
                "0 10px 24px -10px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.42), inset 0 1.5px 1px rgba(255,255,255,0.8), inset 0 -1.5px 1px rgba(255,255,255,0.42)",
            } as React.CSSProperties
          }
        >
          {/* Chromatic blue edge refraction (signature @floodesign detail) */}
          <div
            className="absolute inset-0 rounded-[inherit]"
            style={{
              boxShadow:
                "inset 3px 0 6px -2px rgba(70,120,255,0.82), inset -3px 0 6px -2px rgba(70,120,255,0.82)",
              opacity: "var(--edge-strength)",
              WebkitMask:
                "linear-gradient(90deg, #000 0 20px, transparent 34px calc(100% - 34px), #000 calc(100% - 20px))",
              mask: "linear-gradient(90deg, #000 0 20px, transparent 34px calc(100% - 34px), #000 calc(100% - 20px))",
            }}
          />
          {/* Subtle top specular glass band */}
          <div
            className="absolute inset-x-3 top-[1px] h-[14px] rounded-full"
            style={{
              background:
                "linear-gradient(180deg, rgba(255,255,255,0.34), rgba(255,255,255,0))",
            }}
          />
          {/* Subtle bottom soft reflection */}
          <div
            className="absolute inset-x-4 bottom-[2px] h-[10px] rounded-full"
            style={{
              background:
                "linear-gradient(0deg, rgba(165,195,255,0.22), rgba(255,255,255,0))",
            }}
          />
        </div>

        {/* Interactive Tab Buttons */}
        {labels.map((label, idx) => {
          const Icon = icons[idx];
          const isActive = currentIndex === idx;

          return (
            <button
              key={`${label}-${idx}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={label}
              onClick={() => handleSelect(idx)}
              className={cn(
                "relative z-20 flex h-full w-full flex-col items-center justify-center rounded-full outline-none",
                "transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
                "focus-visible:ring-2 focus-visible:ring-cobalt/70 focus-visible:ring-offset-0",
                isActive ? "-translate-y-[4px]" : "hover:-translate-y-[1px]"
              )}
            >
              <Icon
                className={cn(
                  "h-[19px] w-[19px] transition-all duration-300",
                  isActive
                    ? "text-slate-900 dark:text-white dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.55)]"
                    : "text-slate-600/75 dark:text-white/45"
                )}
              />
              <span
                className={cn(
                  "mt-0.5 text-[10.5px] font-medium leading-none tracking-[-0.01em] transition-all duration-300",
                  isActive
                    ? "opacity-100 text-slate-900 dark:text-white"
                    : "opacity-0 -translate-y-1 text-slate-700 dark:text-white/80"
                )}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default LiquidGlassTabBar;
