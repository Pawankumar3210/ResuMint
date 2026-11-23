import type { AtsDegreeLevel } from "@/types/ats";
import { isNegatedTerm } from "./context";

export const DEGREE_RANK: Record<AtsDegreeLevel, number> = {
  associate: 1,
  bachelor: 2,
  master: 3,
  doctorate: 4,
};

export const DEGREE_LABELS: Record<AtsDegreeLevel, string> = {
  associate: "an associate degree",
  bachelor: "a bachelor's degree",
  master: "a master's degree",
  doctorate: "a doctorate",
};

export const DEGREE_REQUEST_LABELS: Record<AtsDegreeLevel, string> = {
  associate: "Associate degree requested",
  bachelor: "Bachelor's degree requested",
  master: "Master's degree requested",
  doctorate: "Doctorate requested",
};

const DEGREE_PATTERNS: { level: AtsDegreeLevel; pattern: RegExp }[] = [
  {
    level: "doctorate",
    pattern:
      /\b(?:ph\.?\s?d\.?|doctorate|doctoral degree|doctor of philosophy|d\.?\s?phil\.?|edd|ed\.?d\.?)\b/i,
  },
  {
    level: "master",
    pattern:
      /\b(?:master['’]?s?(?:\s+degree)?|master of [a-z]+|m\.?\s?tech|mba|postgraduate degree|m\.?\s?com)\b/i,
  },
  { level: "master", pattern: /\bM\.E\.?\b/ },
  { level: "master", pattern: /\bM\.S\.?\b/ },
  { level: "master", pattern: /\bMS\b/ },
  { level: "master", pattern: /\bM\.?Sc\b/i },
  { level: "master", pattern: /\bM\.A\.?\b/ },
  { level: "master", pattern: /\bMA\b/ },
  {
    level: "bachelor",
    pattern:
      /\b(?:bachelor['’]?s?(?:\s+degree)?|bachelor of [a-z]+|b\.?\s?tech|beng|b\.?eng\.?|undergraduate degree|b\.?\s?com)\b/i,
  },
  { level: "bachelor", pattern: /\bB\.E\.?\b/ },
  { level: "bachelor", pattern: /\bB\.S\.?\b/ },
  { level: "bachelor", pattern: /\bBS\b/ },
  { level: "bachelor", pattern: /\bB\.?Sc\b/i },
  { level: "bachelor", pattern: /\bB\.A\.?\b/ },
  { level: "bachelor", pattern: /\bBA\b/ },
  {
    level: "associate",
    pattern:
      /\b(?:associate['’]?s?\s+degree|associate degree|associate of [a-z]+|a\.?\s?a\.?\s?s\.?)\b/i,
  },
];

const CERTIFICATION_HINTS: { label: string; pattern: RegExp }[] = [
  {
    label: "AWS certification",
    pattern:
      /\baws\b.{0,32}\b(?:certified|certification|certificate|solutions architect|developer associate|sysops|devops engineer)\b/i,
  },
  {
    label: "Azure certification",
    pattern:
      /\bazure\b.{0,32}\b(?:certified|certification|certificate|administrator|fundamentals|solutions architect)\b/i,
  },
  {
    label: "Google Cloud certification",
    pattern:
      /\b(?:google cloud|gcp)\b.{0,32}\b(?:certified|certification|certificate|professional cloud)\b/i,
  },
  { label: "Kubernetes certification", pattern: /\b(?:cka|ckad|cks)\b/i },
  { label: "PMP", pattern: /\bpmp\b/i },
  { label: "CAPM", pattern: /\bcapm\b/i },
  { label: "Scrum Master", pattern: /\bscrum master\b|\b(?:csm|psm)\b/i },
  { label: "CISSP", pattern: /\bcissp\b/i },
  { label: "CCSP", pattern: /\bccsp\b/i },
  { label: "CompTIA Security+", pattern: /\bcomptia\s+security\+|\bsecurity\+/i },
  { label: "CEH", pattern: /\bceh\b/i },
  { label: "CCNA", pattern: /\bccna\b/i },
  { label: "CCNP", pattern: /\bccnp\b/i },
  { label: "Oracle certification", pattern: /\boracle\s+(?:certified|certification|certificate)\b/i },
  {
    label: "Salesforce certification",
    pattern: /\bsalesforce\s+(?:certified|certification|certificate)\b/i,
  },
  { label: "ITIL", pattern: /\bitil\b/i },
  { label: "Six Sigma", pattern: /\bsix\s+sigma\b/i },
];

function isNegatedMatch(text: string, match: RegExpExecArray): boolean {
  return isNegatedTerm(text, match.index, match.index + match[0].length);
}

export function findDegreeLevel(lines: string[]): AtsDegreeLevel | undefined {
  let highest: AtsDegreeLevel | undefined;

  for (const line of lines) {
    for (const degree of DEGREE_PATTERNS) {
      const match = degree.pattern.exec(line);
      if (!match || isNegatedMatch(line, match)) continue;
      if (!highest || DEGREE_RANK[degree.level] > DEGREE_RANK[highest]) {
        highest = degree.level;
      }
    }
  }

  return highest;
}

export function findCertificationHints(lines: string[]): string[] {
  const found = new Set<string>();

  for (const line of lines) {
    for (const certification of CERTIFICATION_HINTS) {
      const match = certification.pattern.exec(line);
      if (!match || isNegatedMatch(line, match)) continue;
      found.add(certification.label);
    }
  }

  return [...found];
}

const CERTIFICATION_RESUME_PATTERNS: Record<string, RegExp> = {
  "AWS certification": /\baws\b|amazon web services/i,
  "Azure certification": /\bazure\b/i,
  "Google Cloud certification": /\b(?:google cloud|gcp)\b/i,
  "Kubernetes certification": /\b(?:kubernetes|cka|ckad|cks)\b/i,
  PMP: /\bpmp\b/i,
  CAPM: /\bcapm\b/i,
  "Scrum Master": /\b(?:scrum|csm|psm)\b/i,
  CISSP: /\bcissp\b/i,
  CCSP: /\bccsp\b/i,
  "CompTIA Security+": /\b(?:comptia\s+)?security\+/i,
  CEH: /\bceh\b/i,
  CCNA: /\bccna\b/i,
  CCNP: /\bccnp\b/i,
  "Oracle certification": /\boracle\b/i,
  "Salesforce certification": /\bsalesforce\b/i,
  ITIL: /\bitil\b/i,
  "Six Sigma": /\bsix\s+sigma\b/i,
};

export function resumeHasCertification(
  label: string,
  certificationText: string
): boolean {
  return CERTIFICATION_RESUME_PATTERNS[label]?.test(certificationText) ?? false;
}
