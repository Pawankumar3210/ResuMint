import { DEFAULT_SUMMARY_TITLE } from "@/constants/resume-defaults";
import { isPhoneCountryCodeOnly } from "@/utils/resumeValidation";

export function formatDateRange(
  startMonth: string,
  startYear: string,
  endMonth: string,
  endYear: string,
  current?: boolean
): string {
  const start = [startMonth, startYear].filter(Boolean).join(" ");
  if (current) return start ? `${start} — Present` : "";
  const end = [endMonth, endYear].filter(Boolean).join(" ");
  if (!start && !end) return "";
  if (start && end) return `${start} — ${end}`;
  return start || end;
}

export function joinNonEmpty(parts: (string | undefined | null)[], separator = " · "): string {
  return parts.filter((p) => p && p.trim().length > 0).join(separator);
}

/** Heading for the summary section, falling back to the default when the
 *  person hasn't renamed it (or has temporarily cleared the field). */
export function getSummaryHeading(summary: { title?: string }): string {
  return summary.title?.trim() || DEFAULT_SUMMARY_TITLE;
}

const BULLET_PREFIX_RE = /^\s*(?:[•●▪◦‣]|[-–—*]\s+|\d+[.)]\s+)\s*/;

/** Splits a description into clean bullet lines, stripping any bullet
 *  markers the person may already have typed so exports never double up.
 *  A PDF can wrap one bullet across multiple extracted lines; when the next
 *  line starts lowercase (or punctuation) and the previous bullet did not end
 *  a sentence, rejoin them so the wrapped continuation is not exported as a
 *  new bullet. */
export function splitDescriptionBullets(text: string): string[] {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(BULLET_PREFIX_RE, "").trim())
    .filter((line) => line.length > 0);

  const merged: string[] = [];
  for (const line of lines) {
    const previous = merged[merged.length - 1];
    const startsLikeContinuation = /^[a-z]/.test(line) || /^[,;:)\]]/.test(line);
    if (previous && startsLikeContinuation && !/[.!?]["')\]]?$/.test(previous)) {
      merged[merged.length - 1] = `${previous} ${line}`;
    } else {
      merged.push(line);
    }
  }
  return merged;
}

export interface ContactItem {
  text: string;
  href?: string;
}

/** Ensures an external profile URL carries a scheme so it can be used as a
 *  clickable link target -- the builder normalizes these fields to bare
 *  domains (e.g. "github.com/x") for display. */
export function withLinkScheme(url: string): string {
  return /^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(url) ? url : `https://${url}`;
}

export interface ProjectLink {
  label: string;
  href: string;
}

/** Project links are shown as short labels ("GitHub", "Live Demo") in the
 *  resume instead of exposing the full URL, while the href keeps the
 *  complete destination for clickable preview/PDF/DOCX/LaTeX output. */
export function getProjectLinks(githubUrl?: string, liveUrl?: string): ProjectLink[] {
  const links: ProjectLink[] = [];
  if (githubUrl?.trim()) {
    links.push({ label: "GitHub", href: withLinkScheme(githubUrl.trim()) });
  }
  if (liveUrl?.trim()) {
    links.push({ label: "Live Demo", href: withLinkScheme(liveUrl.trim()) });
  }
  return links;
}

/** The header contact line, split into individually linkable pieces so
 *  exports can make email and profile URLs clickable while phone/location
 *  stay plain text. Order matches what the preview has always shown. */
export function getContactItems(personal: {
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  codingProfile: string;
}): ContactItem[] {
  const items: (ContactItem | null)[] = [
    personal.email?.trim()
      ? { text: personal.email.trim(), href: `mailto:${personal.email.trim()}` }
      : null,
    personal.phone?.trim() && !isPhoneCountryCodeOnly(personal.phone)
      ? { text: personal.phone.trim() }
      : null,
    personal.location?.trim() ? { text: personal.location.trim() } : null,
    personal.linkedin?.trim()
      ? { text: personal.linkedin.trim(), href: withLinkScheme(personal.linkedin.trim()) }
      : null,
    personal.github?.trim()
      ? { text: personal.github.trim(), href: withLinkScheme(personal.github.trim()) }
      : null,
    personal.portfolio?.trim()
      ? { text: personal.portfolio.trim(), href: withLinkScheme(personal.portfolio.trim()) }
      : null,
    personal.codingProfile?.trim()
      ? {
          text: personal.codingProfile.trim(),
          href: withLinkScheme(personal.codingProfile.trim()),
        }
      : null,
  ];
  return items.filter((item): item is ContactItem => item !== null);
}
