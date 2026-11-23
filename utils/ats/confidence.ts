import type { AtsConfidence, AtsCoverage, AtsMatchType } from "@/types/ats";

/** Confidence in the evidence, not in the user's ability. High means the
 *  exact wording appears in experience, projects, or the summary; medium
 *  means related wording or a supporting section; low means skills-only or
 *  no evidence. */
export function keywordConfidence(
  match: AtsMatchType,
  coverage: AtsCoverage
): AtsConfidence {
  if (match === "none" || coverage === "none" || coverage === "skills") {
    return "low";
  }
  if (coverage === "strong" && match === "exact") return "high";
  if (coverage === "supporting" && match === "exact") return "medium";
  return "medium";
}
