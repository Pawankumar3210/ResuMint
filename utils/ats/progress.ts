import type { AtsAnalysis, AtsCheckpoint } from "@/types/ats";

export interface AtsProgressComparison {
  fixed: string[];
  remaining: string[];
  newlyMissing: string[];
}

export function currentMissingMustHaves(analysis: AtsAnalysis): string[] {
  return analysis.keywords
    .filter(
      (keyword) =>
        keyword.priority === "critical" && keyword.coverage === "none"
    )
    .map((keyword) => keyword.label);
}

export function buildAtsProgressComparison(
  checkpoint: AtsCheckpoint,
  analysis: AtsAnalysis
): AtsProgressComparison {
  const current = currentMissingMustHaves(analysis);
  const currentSet = new Set(current);
  const baseline = Array.isArray(checkpoint.missingCritical)
    ? checkpoint.missingCritical.filter((label) => typeof label === "string")
    : [];
  const baselineSet = new Set(baseline);

  return {
    fixed: baseline.filter((label) => !currentSet.has(label)),
    remaining: current.filter((label) => baselineSet.has(label)),
    newlyMissing: current.filter((label) => !baselineSet.has(label)),
  };
}
