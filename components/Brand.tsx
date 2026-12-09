"use client";

import clsx from "clsx";

export const BRAND = {
  name: "Greenlight",
  tagline: "Test it. Prove it. Ship it.",
  blurb: "QA checklists & release sign-off",
} as const;

/** A leaf with a check cut into it — the sign-off mark. */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      role="img"
      aria-label={`${BRAND.name} logo`}
      className={clsx("shrink-0", className)}
    >
      <path
        d="M27 5c0 11.6-5.6 18.5-13.6 18.5C8.2 23.5 5 20.2 5 15.7 5 9.6 11.9 5 27 5Z"
        className="fill-emerald-600 dark:fill-emerald-500"
      />
      <path
        d="M27 5C16.4 8.6 10.6 15.2 7.6 27"
        className="stroke-emerald-900/35 dark:stroke-emerald-950/50"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="m11.6 14.9 2.9 2.9 6.2-6.6"
        className="stroke-ink-50"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({
  size = "md",
  withTagline = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  withTagline?: boolean;
  className?: string;
}) {
  return (
    <span className={clsx("flex items-center gap-2", className)}>
      <Logo size={size === "lg" ? 34 : size === "md" ? 24 : 20} />
      <span className="min-w-0">
        <span
          className={clsx(
            "block truncate font-display font-semibold leading-tight tracking-tight",
            size === "lg" ? "text-2xl" : size === "md" ? "text-base" : "text-sm",
          )}
        >
          Green<span className="text-emerald-700 dark:text-emerald-400">light</span>
        </span>
        {withTagline && (
          <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-400">
            {BRAND.blurb}
          </span>
        )}
      </span>
    </span>
  );
}
