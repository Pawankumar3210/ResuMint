import type {
  AtsActionStep,
  AtsKeyword,
  AtsKeywordLocation,
  AtsSection,
} from "@/types/ats";
import type { Resume } from "@/types/resume";
import {
  atsSectionLabel,
  matchKeywordInResume,
  type ResumeEvidenceSegment,
} from "./resumeIndex";

const COVERAGE_ORDER: Record<AtsKeyword["coverage"], number> = {
  none: 0,
  skills: 1,
  supporting: 2,
  strong: 3,
};

interface Target {
  section: AtsSection;
  label: string;
}

interface RelatedContext {
  skill: string;
  location: AtsKeywordLocation;
}

function locationTarget(location: AtsKeywordLocation): Target {
  return {
    section: location.section,
    label: location.entryLabel
      ? `${location.sectionLabel} · ${location.entryLabel}`
      : location.sectionLabel,
  };
}

function firstResumeTarget(resume: Resume): Target {
  const experience = resume.experienceEnabled
    ? resume.experience.find(
        (entry) => entry.role.trim() || entry.organization.trim() || entry.description.trim()
      )
    : undefined;
  if (experience) {
    const entryLabel = [experience.role, experience.organization]
      .filter(Boolean)
      .join(" · ");
    const heading = atsSectionLabel(resume, "experience");
    return {
      section: "experience",
      label: entryLabel ? `${heading} · ${entryLabel}` : heading,
    };
  }

  const project = resume.projectsEnabled
    ? resume.projects.find((entry) => entry.name.trim() || entry.description.trim())
    : undefined;
  if (project) {
    const heading = atsSectionLabel(resume, "projects");
    return {
      section: "projects",
      label: project.name.trim()
        ? `${heading} · ${project.name.trim()}`
        : heading,
    };
  }

  return { section: "skills", label: atsSectionLabel(resume, "skills") };
}

function findRelatedContext(
  keyword: AtsKeyword,
  segments: ResumeEvidenceSegment[]
): RelatedContext | null {
  for (const skill of keyword.relatedSkills ?? []) {
    const match = matchKeywordInResume(skill, [], segments);
    const location =
      match.locations.find((item) => item.coverage === "strong") ??
      match.locations[0];
    if (location) return { skill, location };
  }
  return null;
}

function evidenceForCoverage(
  keyword: AtsKeyword,
  resume: Resume,
  segments: ResumeEvidenceSegment[]
): {
  target: Target;
  existingEvidence?: string;
  relatedSkill?: string;
} {
  const bestLocation = keyword.locations[0];
  const related = keyword.coverage === "none" ? findRelatedContext(keyword, segments) : null;

  if (related) {
    const target =
      related.location.coverage === "strong"
        ? locationTarget(related.location)
        : firstResumeTarget(resume);
    return {
      target,
      existingEvidence: related.location.snippet,
      relatedSkill: related.skill,
    };
  }

  if (keyword.coverage === "none") {
    return { target: firstResumeTarget(resume) };
  }

  if (keyword.coverage === "skills" || keyword.coverage === "supporting") {
    const fallback = firstResumeTarget(resume);
    const target =
      fallback.section === "skills" && bestLocation
        ? locationTarget(bestLocation)
        : fallback;
    return {
      target,
      existingEvidence: bestLocation?.snippet,
    };
  }

  return {
    target: bestLocation ? locationTarget(bestLocation) : firstResumeTarget(resume),
    existingEvidence: bestLocation?.snippet,
  };
}

function draftFor(
  keyword: AtsKeyword,
  relatedSkill?: string
): string {
  if (keyword.coverage === "none") {
    const tools = relatedSkill
      ? `${relatedSkill} and ${keyword.label}`
      : keyword.label;
    return `Used ${tools} to [describe what you built or improved], achieving [real result].`;
  }

  if (keyword.coverage === "skills") {
    return `Built [what] using ${keyword.label}, improving [real result].`;
  }

  return `Applied ${keyword.label} to [what you worked on], improving [real result].`;
}

function stepFor(
  keyword: AtsKeyword,
  resume: Resume,
  segments: ResumeEvidenceSegment[]
): AtsActionStep {
  const { target, existingEvidence, relatedSkill } = evidenceForCoverage(
    keyword,
    resume,
    segments
  );
  const missing = keyword.coverage === "none";
  const tone =
    keyword.priority === "critical" ? (missing ? "critical" : "improve") : "tip";
  const title = missing
    ? `Add evidence for ${keyword.label}`
    : keyword.priority === "critical"
      ? `Show ${keyword.label} in context`
      : `Consider ${keyword.label}`;

  let detail: string;
  if (missing) {
    detail = relatedSkill
      ? `Not found yet. You already use ${relatedSkill}, so if ${keyword.label} was part of that same work, name it in ${target.label}.`
      : `Not found yet. Add a concrete example to ${target.label} only if you have real experience with ${keyword.label}.`;
  } else if (keyword.coverage === "skills") {
    detail = `${keyword.label} is listed under Skills, but there is no project or experience example. Show what you built or solved with it in ${target.label}.`;
  } else {
    const location = keyword.locations[0]?.sectionLabel ?? "a supporting section";
    detail = `${keyword.label} appears in ${location}, but not as a concrete experience or project example. Reinforce it in ${target.label} if it is accurate.`;
  }

  return {
    id: `action:${keyword.id}`,
    keywordLabel: keyword.label,
    priority: keyword.priority,
    coverage: keyword.coverage,
    confidence: keyword.confidence,
    tone,
    title,
    detail,
    targetSection: target.section,
    targetLabel: target.label,
    existingEvidence,
    relatedSkills: keyword.relatedSkills,
    draft: draftFor(keyword, relatedSkill),
  };
}

export function buildAtsActionPlan(
  keywords: AtsKeyword[],
  resume: Resume,
  segments: ResumeEvidenceSegment[]
): AtsActionStep[] {
  const criticalGaps = keywords
    .filter(
      (keyword) =>
        keyword.priority === "critical" && keyword.coverage !== "strong"
    )
    .sort(
      (a, b) =>
        COVERAGE_ORDER[a.coverage] - COVERAGE_ORDER[b.coverage] ||
        b.frequency - a.frequency
    );

  const preferredGaps = keywords.filter(
    (keyword) =>
      keyword.priority === "preferred" && keyword.coverage === "none"
  );

  return [...criticalGaps, ...preferredGaps]
    .slice(0, 14)
    .map((keyword) => stepFor(keyword, resume, segments));
}
