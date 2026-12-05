"use client";

import { cn } from "@/lib/utils";

interface DescriptionStyleFieldProps {
  name: string;
  bullets: boolean;
  onChange: (bullets: boolean) => void;
}

export function DescriptionStyleField({ name, bullets, onChange }: DescriptionStyleFieldProps) {
  return (
    <fieldset className="flex flex-col gap-2 sm:col-span-2">
      <legend className="font-mono text-sm font-medium text-foreground">Description format</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          className={cn(
            "flex cursor-pointer items-start gap-2.5 rounded-input border px-3.5 py-3 transition-colors duration-200",
            bullets
              ? "border-primary/60 bg-primary/10 ring-1 ring-primary/25"
              : "border-glass-border hover:bg-primary/5"
          )}
        >
          <input
            type="radio"
            name={name}
            checked={bullets}
            onChange={() => onChange(true)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">Bullet points</span>
            <span className="text-xs text-foreground-secondary">
              Each line becomes a separate bullet.
            </span>
          </span>
        </label>
        <label
          className={cn(
            "flex cursor-pointer items-start gap-2.5 rounded-input border px-3.5 py-3 transition-colors duration-200",
            !bullets
              ? "border-primary/60 bg-primary/10 ring-1 ring-primary/25"
              : "border-glass-border hover:bg-primary/5"
          )}
        >
          <input
            type="radio"
            name={name}
            checked={!bullets}
            onChange={() => onChange(false)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">Paragraph</span>
            <span className="text-xs text-foreground-secondary">
              Keep the description as one block of text.
            </span>
          </span>
        </label>
      </div>
    </fieldset>
  );
}
