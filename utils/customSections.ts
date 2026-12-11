import type { CustomSection, CustomSectionEntry } from "@/types/resume";
import { createId } from "@/lib/id";
import { formatDateRange, splitDescriptionBullets } from "@/utils/helpers";

export function createCustomSectionEntry(
  overrides: Partial<CustomSectionEntry> = {}
): CustomSectionEntry {
  return {
    id: createId(),
    title: "",
    organization: "",
    type: "",
    location: "",
    startMonth: "",
    startYear: "",
    endMonth: "",
    endYear: "",
    current: false,
    description: "",
    bullets: true,
    ...overrides,
  };
}

export function customEntryHasContent(entry: CustomSectionEntry): boolean {
  return [
    entry.title,
    entry.organization,
    entry.type,
    entry.location,
    entry.startMonth,
    entry.startYear,
    entry.endMonth,
    entry.endYear,
    entry.description,
  ].some((value) => value.trim().length > 0);
}

export function getCustomSectionEntries(
  section: CustomSection | undefined
): CustomSectionEntry[] {
  if (!section || section.layout !== "entries") return [];
  return (section.entries ?? []).filter(customEntryHasContent);
}

export function hasCustomSectionBody(section: CustomSection | undefined): boolean {
  if (!section) return false;
  return section.body.trim().length > 0 || getCustomSectionEntries(section).length > 0;
}

export function hasCustomSectionContent(section: CustomSection | undefined): boolean {
  if (!section) return false;
  return (
    section.title.trim().length > 0 ||
    section.body.trim().length > 0 ||
    getCustomSectionEntries(section).length > 0
  );
}

export function formatCustomEntryDateRange(entry: CustomSectionEntry): string {
  return formatDateRange(
    entry.startMonth,
    entry.startYear,
    entry.endMonth,
    entry.endYear,
    entry.current
  );
}

export function customEntryHeading(entry: CustomSectionEntry): string {
  return [entry.title.trim(), entry.organization.trim()].filter(Boolean).join(" — ");
}

export function customEntriesFromText(text: string): CustomSectionEntry[] {
  if (!text.trim()) return [];
  return [
    createCustomSectionEntry({
      description: text.trim(),
      bullets: false,
    }),
  ];
}

export function serializeCustomEntries(entries: CustomSectionEntry[]): string {
  return entries
    .filter(customEntryHasContent)
    .map((entry) => {
      const description = entry.bullets
        ? splitDescriptionBullets(entry.description).join("\n")
        : entry.description.trim();
      return [
        customEntryHeading(entry),
        entry.type.trim(),
        entry.location.trim(),
        formatCustomEntryDateRange(entry),
        description,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
