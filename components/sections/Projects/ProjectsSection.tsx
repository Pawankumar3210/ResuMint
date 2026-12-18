"use client";

import { AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { useResume } from "@/hooks/use-resume";
import { getProjectsHeading } from "@/utils/helpers";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CollapsibleReveal } from "@/components/ui/collapsible-reveal";
import { EntryCard } from "@/components/builder/entry-card";
import { DescriptionStyleField } from "@/components/builder/description-style-field";
import {
  MAX_PROJECTS,
  MAX_PROJECT_DESCRIPTION_LENGTH,
  MONTH_OPTIONS,
  YEAR_OPTIONS,
} from "@/constants/resume-defaults";
import {
  cleanMultilineWhitespace,
  cleanWhitespace,
  isValidUrl,
  normalizeProfileUrl,
} from "@/utils/resumeValidation";

export function ProjectsSection() {
  const {
    resume,
    addProject,
    updateProject,
    removeProject,
    moveProject,
    duplicateProject,
    setProjectsTitle,
    setProjectsEnabled,
  } = useResume();
  const atLimit = resume.projects.length >= MAX_PROJECTS;

  return (
    <div className="flex flex-col gap-4">
      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground transition-colors hover:text-primary">
        <input
          type="checkbox"
          checked={resume.projectsEnabled}
          onChange={(e) => setProjectsEnabled(e.target.checked)}
          className="h-4 w-4 rounded accent-primary transition-transform"
        />
        Include a projects section on my resume
      </label>

      <CollapsibleReveal show={resume.projectsEnabled}>
        <div className="flex flex-col gap-4">
          <Input
            label="Section Title"
            value={resume.projectsTitle ?? ""}
            onChange={(e) => setProjectsTitle(e.target.value)}
            onBlur={() => setProjectsTitle(getProjectsHeading(resume))}
            placeholder="e.g. Projects, Selected Work, Personal Projects"
            hint="This heading appears above your projects on the resume."
          />
          <AnimatePresence initial={false}>
            {resume.projects.map((entry, index) => (
              <EntryCard
                key={entry.id}
                title={entry.name || `Project ${index + 1}`}
                onRemove={() => removeProject(entry.id)}
                onDuplicate={atLimit ? undefined : () => duplicateProject(entry.id)}
                onMoveUp={() => moveProject(entry.id, "up")}
                onMoveDown={() => moveProject(entry.id, "down")}
                canMoveUp={index > 0}
                canMoveDown={index < resume.projects.length - 1}
              >
                <Input
                  label="Project Name"
                  value={entry.name}
                  onChange={(e) => updateProject(entry.id, { name: e.target.value })}
                  onBlur={() => updateProject(entry.id, { name: cleanWhitespace(entry.name) })}
                  placeholder="CampusLink - College Social Graph"
                />
                <DescriptionStyleField
                  name={`project-description-format-${entry.id}`}
                  bullets={entry.bullets}
                  onChange={(bullets) => updateProject(entry.id, { bullets })}
                />
                <Textarea
                  label="Description"
                  value={entry.description}
                  onChange={(e) =>
                    updateProject(entry.id, {
                      description: e.target.value.slice(0, MAX_PROJECT_DESCRIPTION_LENGTH),
                    })
                  }
                  onBlur={() =>
                    updateProject(entry.id, { description: cleanMultilineWhitespace(entry.description) })
                  }
                  maxLength={MAX_PROJECT_DESCRIPTION_LENGTH}
                  rows={8}
                  placeholder={
                    entry.bullets
                      ? "One achievement per line, e.g.\nBuilt a real-time feed and DMs used by 1.2k monthly users\nOptimized the feed query from O(n^2) to O(n log n)"
                      : "Real-time feed and DMs, 1.2k MAU in first month. Optimized feed query from O(n^2) to O(n log n)."
                  }
                />
                {/* Label-left, field-right -- deliberately not the standard
                    label-above-field layout the rest of the form uses, since
                    this is a single short line (comma-separated tech names)
                    rather than a paragraph, and reads more naturally as one
                    continuous row: "Tech Stack: React, Node.js, MongoDB". */}
                <div className="flex items-center gap-3">
                  <label
                    htmlFor={`tech-stack-${entry.id}`}
                    className="shrink-0 font-mono text-sm font-medium text-foreground"
                  >
                    Tech Stack
                    <span className="ml-1.5 font-normal text-foreground-secondary">(optional)</span>
                  </label>
                  <input
                    id={`tech-stack-${entry.id}`}
                    type="text"
                    value={entry.techStack}
                    onChange={(e) => updateProject(entry.id, { techStack: e.target.value })}
                    onBlur={() => updateProject(entry.id, { techStack: cleanWhitespace(entry.techStack) })}
                    placeholder="React, Node.js, MongoDB"
                    className="h-11 min-w-0 flex-1 rounded-input border border-glass-border bg-transparent px-3.5 text-sm text-foreground
                               glass-surface placeholder:text-foreground-secondary/60
                               transition-all duration-200 ease-out
                               focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="GitHub URL"
                    optional
                    value={entry.githubUrl}
                    onChange={(e) => updateProject(entry.id, { githubUrl: e.target.value })}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData("text");
                      if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
                        e.preventDefault();
                        updateProject(entry.id, { githubUrl: normalizeProfileUrl(pasted) });
                      }
                    }}
                    onBlur={() => updateProject(entry.id, { githubUrl: normalizeProfileUrl(entry.githubUrl) })}
                    placeholder="github.com/aaravmehta/campuslink"
                    error={entry.githubUrl && !isValidUrl(entry.githubUrl) ? "Enter a valid URL." : undefined}
                  />
                  <Input
                    label="Live Demo URL"
                    optional
                    value={entry.liveUrl}
                    onChange={(e) => updateProject(entry.id, { liveUrl: e.target.value })}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData("text");
                      if (pasted && /^(https?:\/\/|www\.)/i.test(pasted.trim())) {
                        e.preventDefault();
                        updateProject(entry.id, { liveUrl: normalizeProfileUrl(pasted) });
                      }
                    }}
                    onBlur={() => updateProject(entry.id, { liveUrl: normalizeProfileUrl(entry.liveUrl) })}
                    placeholder="campuslink.app"
                    error={entry.liveUrl && !isValidUrl(entry.liveUrl) ? "Enter a valid URL." : undefined}
                  />
                </div>

                <label className="flex items-center gap-2 text-sm text-foreground-secondary">
                  <input
                    type="checkbox"
                    checked={entry.showDates}
                    onChange={(e) => updateProject(entry.id, { showDates: e.target.checked })}
                    className="h-4 w-4 rounded accent-primary"
                  />
                  Include start and end dates
                </label>

                <CollapsibleReveal show={entry.showDates} gap="gap-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Select
                      label="Start Month"
                      options={MONTH_OPTIONS}
                      value={entry.startMonth}
                      onChange={(e) => updateProject(entry.id, { startMonth: e.target.value })}
                    />
                    <Select
                      label="Start Year"
                      options={YEAR_OPTIONS}
                      value={entry.startYear}
                      onChange={(e) => updateProject(entry.id, { startYear: e.target.value })}
                    />
                  </div>

                  <label className="flex items-center gap-2 text-sm text-foreground-secondary">
                    <input
                      type="checkbox"
                      checked={entry.current}
                      onChange={(e) => updateProject(entry.id, { current: e.target.checked })}
                      className="h-4 w-4 rounded accent-primary"
                    />
                    I&apos;m still working on this project
                  </label>

                  <CollapsibleReveal
                    show={!entry.current}
                    contentClassName="grid grid-cols-1 gap-4 sm:grid-cols-2"
                  >
                    <Select
                      label="End Month"
                      options={MONTH_OPTIONS}
                      value={entry.endMonth}
                      onChange={(e) => updateProject(entry.id, { endMonth: e.target.value })}
                    />
                    <Select
                      label="End Year"
                      options={YEAR_OPTIONS}
                      value={entry.endYear}
                      onChange={(e) => updateProject(entry.id, { endYear: e.target.value })}
                    />
                  </CollapsibleReveal>
                </CollapsibleReveal>
              </EntryCard>
            ))}
          </AnimatePresence>

              <Button
                variant="secondary"
                size="sm"
                onClick={addProject}
                disabled={atLimit}
                className="self-start"
              >
                <Plus size={15} /> {atLimit ? "5 project limit reached" : "Add Project"}
              </Button>
        </div>
      </CollapsibleReveal>
    </div>
  );
}
