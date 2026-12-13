"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlignLeft, BriefcaseBusiness, PanelLeft, PanelRight, Plus } from "lucide-react";
import { useResume } from "@/hooks/use-resume";
import type { CustomSection, CustomSectionEntry, CustomSectionLayout } from "@/types/resume";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CollapsibleReveal } from "@/components/ui/collapsible-reveal";
import { EntryCard } from "@/components/builder/entry-card";
import { DescriptionStyleField } from "@/components/builder/description-style-field";
import { MONTH_OPTIONS, YEAR_OPTIONS } from "@/constants/resume-defaults";
import { createId } from "@/lib/id";
import {
  createCustomSectionEntry,
  customEntriesFromText,
  serializeCustomEntries,
} from "@/utils/customSections";
import { cn } from "@/lib/utils";

function LayoutOption({
  active,
  icon,
  title,
  description,
  onClick,
  layoutId,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  layoutId: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-200",
        active
          ? "text-primary-foreground font-semibold"
          : "text-foreground-secondary hover:text-foreground"
      )}
    >
      {active && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 rounded-full bg-primary shadow-xs"
          transition={{ type: "spring", stiffness: 500, damping: 35 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">
        {icon}
        {title}
      </span>
      <span
        className={cn(
          "relative z-10 text-[10px] font-normal",
          active ? "text-primary-foreground/75" : "text-foreground-secondary/70"
        )}
      >
        {description}
      </span>
    </button>
  );
}

function CustomSectionFormBase({
  section,
  onUpdate,
  checkboxLabel,
}: {
  section: CustomSection;
  onUpdate: (patch: Partial<CustomSection>) => void;
  checkboxLabel: string;
}) {
  const { enabled, title, body, column, layout, entries } = section;
  const safeEntries = entries ?? [];

  const commitEntries = (nextEntries: CustomSectionEntry[]) => {
    onUpdate({
      layout: "entries",
      entries: nextEntries,
      body: serializeCustomEntries(nextEntries),
    });
  };

  const updateEntry = (id: string, patch: Partial<CustomSectionEntry>) => {
    commitEntries(
      safeEntries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry))
    );
  };

  const moveEntry = (index: number, direction: "up" | "down") => {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= safeEntries.length) return;
    const next = [...safeEntries];
    [next[index], next[target]] = [next[target], next[index]];
    commitEntries(next);
  };

  const duplicateEntry = (index: number) => {
    const entry = safeEntries[index];
    const next = [...safeEntries];
    next.splice(index + 1, 0, { ...entry, id: createId() });
    commitEntries(next);
  };

  const switchLayout = (nextLayout: CustomSectionLayout) => {
    if (nextLayout === layout) return;

    if (nextLayout === "text") {
      onUpdate({
        layout: "text",
        body: serializeCustomEntries(safeEntries) || body,
      });
      return;
    }

    const serialized = serializeCustomEntries(safeEntries);
    const bodyChanged =
      body.trim().length > 0 && body.trim() !== serialized.trim();
    const nextEntries = bodyChanged ? customEntriesFromText(body) : safeEntries;
    onUpdate({
      layout: "entries",
      entries: nextEntries,
      body: serializeCustomEntries(nextEntries),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground transition-colors hover:text-primary">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onUpdate({ enabled: e.target.checked })}
          className="h-4 w-4 rounded accent-primary transition-transform"
        />
        {checkboxLabel}
      </label>

      <CollapsibleReveal show={enabled}>
        <div className="flex flex-col gap-4">
          <Input
            label="Section Title"
            value={title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="e.g. Publications, Volunteering, Hobbies"
          />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-xs font-medium text-foreground">
                Content Style
              </span>
              <span className="text-[11px] text-foreground-secondary">
                (How this section is rendered)
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Custom section content style"
              className="relative flex rounded-full border border-glass-border bg-muted/40 p-0.5 text-xs font-medium shadow-2xs"
            >
              <LayoutOption
                active={layout !== "entries"}
                icon={<AlignLeft size={13} />}
                title="Description"
                description="Free text"
                onClick={() => switchLayout("text")}
                layoutId={`custom-style-pill-${checkboxLabel}`}
              />
              <LayoutOption
                active={layout === "entries"}
                icon={<BriefcaseBusiness size={13} />}
                title="Experience style"
                description="Entries & bullets"
                onClick={() => switchLayout("entries")}
                layoutId={`custom-style-pill-${checkboxLabel}`}
              />
            </div>
            <p className="text-[11px] text-foreground-secondary/80">
              {layout === "entries"
                ? "Entries show a title, dates, and bullet points like the Experience section."
                : "Content is shown as one free-text paragraph, exactly as typed."}
            </p>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {layout === "entries" ? (
              <motion.div
                key="entries"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col gap-3"
              >
                <AnimatePresence initial={false}>
                  {safeEntries.map((entry, index) => (
                    <EntryCard
                      key={entry.id}
                      title={entry.title || entry.organization || `Entry ${index + 1}`}
                      onRemove={() =>
                        commitEntries(safeEntries.filter((item) => item.id !== entry.id))
                      }
                      onDuplicate={() => duplicateEntry(index)}
                      onMoveUp={() => moveEntry(index, "up")}
                      onMoveDown={() => moveEntry(index, "down")}
                      canMoveUp={index > 0}
                      canMoveDown={index < safeEntries.length - 1}
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label="Title"
                          value={entry.title}
                          onChange={(e) => updateEntry(entry.id, { title: e.target.value })}
                          placeholder="Volunteer"
                        />
                        <Input
                          label="Organization"
                          optional
                          value={entry.organization}
                          onChange={(e) =>
                            updateEntry(entry.id, { organization: e.target.value })
                          }
                          placeholder="Help the Needy"
                        />
                        <Input
                          label="Label"
                          optional
                          value={entry.type}
                          onChange={(e) => updateEntry(entry.id, { type: e.target.value })}
                          placeholder="Club Experience"
                        />
                        <Input
                          label="Location"
                          optional
                          value={entry.location}
                          onChange={(e) => updateEntry(entry.id, { location: e.target.value })}
                          placeholder="Remote"
                        />
                        <DescriptionStyleField
                          name={`custom-entry-description-format-${entry.id}`}
                          bullets={entry.bullets}
                          onChange={(bullets) => updateEntry(entry.id, { bullets })}
                        />
                        <div className="sm:col-span-2">
                          <Textarea
                            label="Description"
                            value={entry.description}
                            onChange={(e) =>
                              updateEntry(entry.id, { description: e.target.value })
                            }
                            rows={5}
                            placeholder={
                              entry.bullets
                                ? "One achievement per line, e.g.\nSelected amongst top 100 from 21,000+ applicants\nEngaged in 1:1 technical mentorship"
                                : "Part of a dedicated community for Women in STEM."
                            }
                          />
                        </div>
                        <Select
                          label="Start Month"
                          options={MONTH_OPTIONS}
                          value={entry.startMonth}
                          onChange={(e) =>
                            updateEntry(entry.id, { startMonth: e.target.value })
                          }
                        />
                        <Select
                          label="Start Year"
                          options={YEAR_OPTIONS}
                          value={entry.startYear}
                          onChange={(e) =>
                            updateEntry(entry.id, { startYear: e.target.value })
                          }
                        />

                        <label className="flex items-center gap-2 text-sm text-foreground-secondary sm:col-span-2">
                          <input
                            type="checkbox"
                            checked={entry.current}
                            onChange={(e) =>
                              updateEntry(entry.id, { current: e.target.checked })
                            }
                            className="h-4 w-4 rounded accent-primary"
                          />
                          I currently do this
                        </label>

                        <CollapsibleReveal
                          show={!entry.current}
                          className="sm:col-span-2"
                          contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2"
                        >
                          <Select
                            label="End Month"
                            options={MONTH_OPTIONS}
                            value={entry.endMonth}
                            onChange={(e) =>
                              updateEntry(entry.id, { endMonth: e.target.value })
                            }
                          />
                          <Select
                            label="End Year"
                            options={YEAR_OPTIONS}
                            value={entry.endYear}
                            onChange={(e) =>
                              updateEntry(entry.id, { endYear: e.target.value })
                            }
                          />
                        </CollapsibleReveal>
                      </div>
                    </EntryCard>
                  ))}
                </AnimatePresence>

                {safeEntries.length === 0 && (
                  <p className="rounded-input border border-dashed border-glass-border px-3.5 py-3 text-xs text-foreground-secondary">
                    Add an entry to show this section like Experience.
                  </p>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => commitEntries([...safeEntries, createCustomSectionEntry()])}
                  className="self-start"
                >
                  <Plus size={15} /> Add Entry
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="text"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                <Textarea
                  label="Section Content"
                  value={body}
                  onChange={(e) => onUpdate({ body: e.target.value })}
                  placeholder="Write freely -- this appears as plain paragraph text under your title, exactly as typed."
                  rows={5}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-xs font-medium text-foreground">
                Modern Layout Column
              </span>
              <span className="text-[11px] text-foreground-secondary">
                (Modern two-column layout only)
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Modern layout column"
              className="relative flex rounded-full border border-glass-border bg-muted/40 p-0.5 text-xs font-medium shadow-2xs"
            >
              <button
                type="button"
                role="radio"
                aria-checked={column === "left"}
                onClick={() => onUpdate({ column: "left" })}
                className={cn(
                  "relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 px-3 text-xs font-medium transition-colors duration-200",
                  column === "left"
                    ? "text-primary-foreground font-semibold"
                    : "text-foreground-secondary hover:text-foreground"
                )}
              >
                {column === "left" && (
                  <motion.span
                    layoutId={`custom-col-pill-${checkboxLabel}`}
                    className="absolute inset-0 rounded-full bg-primary shadow-xs"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <PanelLeft size={13} />
                  Left Section (Sidebar)
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={column !== "left"}
                onClick={() => onUpdate({ column: "right" })}
                className={cn(
                  "relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 px-3 text-xs font-medium transition-colors duration-200",
                  column !== "left"
                    ? "text-primary-foreground font-semibold"
                    : "text-foreground-secondary hover:text-foreground"
                )}
              >
                {column !== "left" && (
                  <motion.span
                    layoutId={`custom-col-pill-${checkboxLabel}`}
                    className="absolute inset-0 rounded-full bg-primary shadow-xs"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <PanelRight size={13} />
                  Right Section (Main)
                </span>
              </button>
            </div>
            <p className="text-[11px] text-foreground-secondary/80">
              {column === "left"
                ? "Positioned in the left sidebar alongside Education, Skills, and Certifications."
                : "Positioned in the right main column alongside Experience and Projects."}
            </p>
          </div>
        </div>
      </CollapsibleReveal>
    </div>
  );
}

export function CustomSectionForm() {
  const { resume, updateCustomSection } = useResume();
  return (
    <CustomSectionFormBase
      section={resume.custom}
      onUpdate={updateCustomSection}
      checkboxLabel="Include a custom section on my resume"
    />
  );
}

export function CustomSectionForm2() {
  const { resume, updateCustomSection2 } = useResume();
  return (
    <CustomSectionFormBase
      section={resume.custom2}
      onUpdate={updateCustomSection2}
      checkboxLabel="Include a second custom section on my resume"
    />
  );
}

export function CustomSectionForm3() {
  const { resume, updateCustomSection3 } = useResume();
  return (
    <CustomSectionFormBase
      section={resume.custom3}
      onUpdate={updateCustomSection3}
      checkboxLabel="Include a third custom section on my resume"
    />
  );
}
