"use client";

import React from "react";
import { Shield, Lock, Globe, Compass, KeyRound, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GlassEffectProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  style?: React.CSSProperties;
  href?: string;
  target?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  type?: "button" | "submit" | "reset";
  ariaLabel?: string;
  /** Visual tint tuned for dark/light surfaces; defaults to theme-adaptive glass */
  tone?: "adaptive" | "dark" | "light";
  /** Disable SVG refraction filter (useful inside sticky bars or high-scroll containers) */
  disableDistortion?: boolean;
}

export interface DockIcon {
  src?: string;
  icon?: React.ComponentType<{ className?: string }>;
  alt: string;
  active?: boolean;
  badge?: string;
  onClick?: () => void;
}

const LIQUID_EASE = "cubic-bezier(0.175, 0.885, 0.32, 2.2)";

/**
 * Reusable Liquid Glass surface wrapper with layered backdrop blur,
 * optional SVG refraction filter, and crisp specular inner bevels.
 */
export const GlassEffect: React.FC<GlassEffectProps> = ({
  children,
  className = "",
  contentClassName = "",
  style = {},
  href,
  target = "_blank",
  onClick,
  type = "button",
  ariaLabel,
  tone = "adaptive",
  disableDistortion = false,
}) => {
  const glassStyle: React.CSSProperties = {
    boxShadow:
      tone === "light"
        ? "0 6px 12px rgba(0, 0, 0, 0.14), 0 0 24px rgba(0, 0, 0, 0.08)"
        : "0 10px 30px -10px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06)",
    transitionTimingFunction: LIQUID_EASE,
    ...style,
  };

  const tintClass =
    tone === "dark"
      ? "bg-slate-950/45"
      : tone === "light"
        ? "bg-white/25"
        : "bg-white/55 dark:bg-slate-950/40";

  const rimClass =
    tone === "dark"
      ? "shadow-[inset_1px_1px_0.5px_0_rgba(255,255,255,0.22),inset_-1px_-1px_1px_0_rgba(255,255,255,0.06)]"
      : tone === "light"
        ? "shadow-[inset_2px_2px_1px_0_rgba(255,255,255,0.5),inset_-1px_-1px_1px_1px_rgba(255,255,255,0.35)]"
        : "shadow-[inset_1px_1px_1px_0_rgba(255,255,255,0.75),inset_-1px_-1px_1px_0_rgba(15,23,42,0.08)] dark:shadow-[inset_1px_1px_0.5px_0_rgba(255,255,255,0.2),inset_-1px_-1px_1px_0_rgba(255,255,255,0.05)]";

  const inner = (
    <>
      {/* Layer 1: Backdrop blur + optional liquid distortion filter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
        style={{
          backdropFilter: "blur(12px) saturate(1.35)",
          WebkitBackdropFilter: "blur(12px) saturate(1.35)",
          filter: disableDistortion ? undefined : "url(#glass-distortion)",
          isolation: "isolate",
        }}
      />
      {/* Layer 2: Translucent tint */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-colors duration-300",
          tintClass
        )}
      />
      {/* Layer 3: Specular inner bevel highlight */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]",
          rimClass
        )}
      />
      {/* Content */}
      <div className={cn("relative z-30", contentClassName)}>{children}</div>
    </>
  );

  const sharedClass = cn(
    "relative flex overflow-hidden transition-all duration-500",
    className
  );

  if (href) {
    const isHashLink = href.startsWith("#");
    const resolvedTarget = isHashLink ? undefined : target;
    return (
      <a
        href={href}
        target={resolvedTarget}
        rel={resolvedTarget === "_blank" ? "noopener noreferrer" : undefined}
        aria-label={ariaLabel}
        onClick={onClick}
        className={cn(sharedClass, "cursor-pointer")}
        style={glassStyle}
      >
        {inner}
      </a>
    );
  }

  if (onClick) {
    return (
      <button
        type={type}
        aria-label={ariaLabel}
        onClick={onClick}
        className={cn(sharedClass, "cursor-pointer")}
        style={glassStyle}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={sharedClass} style={glassStyle}>
      {inner}
    </div>
  );
};

/**
 * Liquid Glass Dock — accepts either Lucide icon components or image sources.
 * Designed for crisp Linear/Raycast-style navigation with subtle spring magnification.
 */
export const GlassDock: React.FC<{
  icons: DockIcon[];
  href?: string;
  className?: string;
  tone?: "adaptive" | "dark" | "light";
  disableDistortion?: boolean;
}> = ({
  icons,
  href,
  className,
  tone = "adaptive",
  disableDistortion = false,
}) => (
  <GlassEffect
    href={href}
    tone={tone}
    disableDistortion={disableDistortion}
    className={cn(
      "rounded-[24px] p-1.5 border border-black/10 dark:border-white/10",
      className
    )}
    contentClassName="flex items-center gap-1 overflow-x-auto cn-no-scrollbar"
  >
    {icons.map((item, index) => {
      const IconComponent = item.icon;
      const isActive = Boolean(item.active);

      return (
        <button
          key={`${item.alt}-${index}`}
          type="button"
          onClick={item.onClick}
          title={item.alt}
          aria-label={item.alt}
          aria-pressed={item.active !== undefined ? isActive : undefined}
          className={cn(
            "group relative flex shrink-0 items-center justify-center rounded-[18px] transition-all duration-300",
            item.src
              ? "h-12 w-12 p-1 hover:scale-110"
              : "h-11 w-11 sm:h-12 sm:w-12 hover:bg-black/5 dark:hover:bg-white/10 hover:-translate-y-0.5",
            isActive &&
              "bg-cobalt/15 text-cobalt ring-1 ring-cobalt/40 dark:bg-cobalt/20 dark:text-blue-300"
          )}
          style={{
            transformOrigin: "center center",
            transitionTimingFunction: LIQUID_EASE,
          }}
        >
          {item.src ? (
            <img
              src={item.src}
              alt={item.alt}
              className="h-full w-full rounded-[14px] object-cover"
            />
          ) : IconComponent ? (
            <IconComponent
              className={cn(
                "h-[18px] w-[18px] transition-transform duration-300 group-hover:scale-110",
                isActive
                  ? "text-cobalt dark:text-blue-300"
                  : "text-foreground/75 group-hover:text-foreground"
              )}
            />
          ) : null}

          {/* Subtle active indicator dot (Linear / macOS dock cue) */}
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 h-1 w-1 rounded-full bg-cobalt dark:bg-blue-300"
            />
          )}
        </button>
      );
    })}
  </GlassEffect>
);

/**
 * Liquid Glass Button — refined CTA with spring press response.
 */
export const GlassButton: React.FC<{
  children: React.ReactNode;
  href?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
  className?: string;
  tone?: "adaptive" | "dark" | "light";
  disableDistortion?: boolean;
}> = ({
  children,
  href,
  onClick,
  className,
  tone = "adaptive",
  disableDistortion = false,
}) => (
  <GlassEffect
    href={href}
    onClick={onClick}
    tone={tone}
    disableDistortion={disableDistortion}
    className={cn(
      "rounded-full border border-black/10 px-5 py-2.5 text-sm font-medium text-foreground hover:scale-[1.03] active:scale-[0.98] dark:border-white/15",
      className
    )}
    contentClassName="flex items-center gap-2 transition-transform duration-300"
  >
    {children}
  </GlassEffect>
);

/**
 * Hidden SVG displacement filter used by <GlassEffect />.
 * Mount once near the root of the app. Uses zero-size fixed container instead
 * of display:none so Chromium, Firefox, and Safari resolve url(#glass-distortion).
 */
export const GlassFilter: React.FC = () => (
  <svg
    aria-hidden="true"
    className="pointer-events-none fixed h-0 w-0 overflow-hidden"
  >
    <defs>
      <filter
        id="glass-distortion"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        filterUnits="objectBoundingBox"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.008 0.012"
          numOctaves="1"
          seed="17"
          result="turbulence"
        />
        <feComponentTransfer in="turbulence" result="mapped">
          <feFuncR type="gamma" amplitude="1" exponent="10" offset="0.5" />
          <feFuncG type="gamma" amplitude="0" exponent="1" offset="0" />
          <feFuncB type="gamma" amplitude="0" exponent="1" offset="0.5" />
        </feComponentTransfer>
        <feGaussianBlur in="turbulence" stdDeviation="3" result="softMap" />
        <feSpecularLighting
          in="softMap"
          surfaceScale="4"
          specularConstant="0.9"
          specularExponent="100"
          lightingColor="white"
          result="specLight"
        >
          <fePointLight x="-200" y="-200" z="300" />
        </feSpecularLighting>
        <feComposite
          in="specLight"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="1"
          k4="0"
          result="litImage"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="softMap"
          scale="80"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </defs>
  </svg>
);

/**
 * Standalone showcase component matching the original 21st.dev default export API.
 */
export const Component: React.FC = () => {
  const dockIcons: DockIcon[] = [
    { icon: Shield, alt: "Security", active: true },
    { icon: Lock, alt: "SSL Checker" },
    { icon: Globe, alt: "IP Checker" },
    { icon: Compass, alt: "DNS Lookup" },
    { icon: KeyRound, alt: "Password Tester" },
    { icon: Terminal, alt: "Console" },
  ];

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#070a14]">
      <img
        src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=80"
        alt="Cybersecurity abstract circuit background"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070a14]/70 via-[#0b1022]/55 to-[#070a14]/90"
      />
      <GlassFilter />

      <div className="relative z-10 flex w-full flex-col items-center justify-center gap-6 px-4">
        <GlassDock icons={dockIcons} tone="dark" />
        <GlassButton tone="dark" className="px-7 py-3.5 text-base text-white">
          <span>Inspect every link before you trust it</span>
        </GlassButton>
      </div>
    </div>
  );
};

export default Component;
