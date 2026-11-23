import {
  ATS_CONFIDENCE_DESCRIPTIONS,
  ATS_CONFIDENCE_LABELS,
} from "@/constants/ats-taxonomy";
import type { AtsConfidence } from "@/types/ats";
import { cn } from "@/lib/utils";

const CONFIDENCE_CLASSES: Record<AtsConfidence, string> = {
  high: "border-success/25 bg-success/10 text-success",
  medium: "border-primary/25 bg-primary/10 text-primary",
  low: "border-glass-border bg-muted/60 text-foreground-secondary",
};

const CONFIDENCE_SHORT_LABELS: Record<AtsConfidence, string> = {
  high: "High evidence",
  medium: "Medium evidence",
  low: "Low evidence",
};

export function AtsConfidenceBadge({
  confidence,
  className,
}: {
  confidence: AtsConfidence;
  className?: string;
}) {
  return (
    <span
      title={ATS_CONFIDENCE_DESCRIPTIONS[confidence]}
      aria-label={`${ATS_CONFIDENCE_LABELS[confidence]}. ${ATS_CONFIDENCE_DESCRIPTIONS[confidence]}`}
      className={cn(
        "rounded-chip border px-1.5 py-0.5 text-[10px] font-medium",
        CONFIDENCE_CLASSES[confidence],
        className
      )}
    >
      {CONFIDENCE_SHORT_LABELS[confidence]}
    </span>
  );
}
