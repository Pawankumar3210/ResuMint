"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export function scoreLabel(score: number): string {
  if (score >= 80) return "Strong";
  if (score >= 60) return "Good";
  if (score >= 40) return "Fair";
  return "Needs work";
}

export function scoreTextClass(score: number): string {
  if (score >= 80) return "text-success";
  if (score >= 60) return "text-primary";
  if (score >= 40) return "text-warning";
  return "text-error";
}

function scoreColor(score: number): string {
  if (score >= 80) return "var(--success)";
  if (score >= 60) return "var(--primary)";
  if (score >= 40) return "var(--warning)";
  return "var(--error)";
}

export function AtsScoreRing({
  score,
  label,
  icon,
  size = "md",
}: {
  score: number;
  label: string;
  icon?: ReactNode;
  size?: "sm" | "md";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const dimension = size === "sm" ? "h-16 w-16" : "h-24 w-24";
  const prefersReducedMotion = useReducedMotion();
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;

    const controls = animate(0, clamped, {
      duration: 0.85,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (value) => setAnimatedScore(value),
    });
    return () => controls.stop();
  }, [clamped, prefersReducedMotion]);

  const displayedScore = Math.round(prefersReducedMotion ? clamped : animatedScore);
  const ringProgress = prefersReducedMotion ? clamped : animatedScore;

  return (
    <div
      className={cn("ats-score-ring relative shrink-0 rounded-full p-[5px]", dimension)}
      style={{
        background: `conic-gradient(${scoreColor(clamped)} ${ringProgress * 3.6}deg, color-mix(in srgb, var(--foreground) 10%, transparent) 0deg)`,
      }}
      role="img"
      aria-label={`${label}: ${clamped} out of 100`}
    >
      <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-popover">
        {icon && <span className="mb-0.5 text-foreground-secondary">{icon}</span>}
        <span
          className={cn(
            "font-display font-bold tabular-nums leading-none",
            size === "sm" ? "text-lg" : "text-2xl",
            scoreTextClass(clamped)
          )}
        >
          {displayedScore}
        </span>
        <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wider text-foreground-secondary">
          / 100
        </span>
      </div>
    </div>
  );
}
