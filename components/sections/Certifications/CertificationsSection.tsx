"use client";

import { AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { useResume } from "@/hooks/use-resume";
import { getCertificationsHeading } from "@/utils/helpers";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { EntryCard } from "@/components/builder/entry-card";
import { CollapsibleReveal } from "@/components/ui/collapsible-reveal";
import { MONTH_OPTIONS, YEAR_OPTIONS } from "@/constants/resume-defaults";

export function CertificationsSection() {
  const {
    resume,
    addCertification,
    updateCertification,
    removeCertification,
    moveCertification,
    duplicateCertification,
    setCertificationsTitle,
    setCertificationsEnabled,
  } = useResume();

  return (
    <div className="flex flex-col gap-4">
      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground transition-colors hover:text-primary">
        <input
          type="checkbox"
          checked={resume.certificationsEnabled}
          onChange={(e) => setCertificationsEnabled(e.target.checked)}
          className="h-4 w-4 rounded accent-primary transition-transform"
        />
        Include a certifications section on my resume
      </label>

      <CollapsibleReveal show={resume.certificationsEnabled}>
        <Input
          label="Section Title"
          value={resume.certificationsTitle ?? ""}
          onChange={(e) => setCertificationsTitle(e.target.value)}
          onBlur={() => setCertificationsTitle(getCertificationsHeading(resume))}
          placeholder="e.g. Certifications, Licenses & Certificates"
          hint="This heading appears above your certifications on the resume."
        />
        <AnimatePresence initial={false}>
          {resume.certifications.map((entry, index) => (
            <EntryCard
              key={entry.id}
              title={entry.name || `Certification ${index + 1}`}
              onRemove={() => removeCertification(entry.id)}
              onDuplicate={() => duplicateCertification(entry.id)}
              onMoveUp={() => moveCertification(entry.id, "up")}
              onMoveDown={() => moveCertification(entry.id, "down")}
              canMoveUp={index > 0}
              canMoveDown={index < resume.certifications.length - 1}
            >
              <Input
                label="Certificate Name"
                value={entry.name}
                onChange={(e) => updateCertification(entry.id, { name: e.target.value })}
                placeholder="AWS Certified Developer - Associate"
              />
              <Input
                label="Issuing Organization"
                value={entry.organization}
                onChange={(e) => updateCertification(entry.id, { organization: e.target.value })}
                placeholder="Amazon Web Services"
              />
              <div className="grid grid-cols-2 gap-4">
                <Select
                  label="Month"
                  options={MONTH_OPTIONS}
                  value={entry.month}
                  onChange={(e) => updateCertification(entry.id, { month: e.target.value })}
                />
                <Select
                  label="Year"
                  options={YEAR_OPTIONS}
                  value={entry.year}
                  onChange={(e) => updateCertification(entry.id, { year: e.target.value })}
                />
              </div>
            </EntryCard>
          ))}
        </AnimatePresence>

        <Button variant="secondary" size="sm" onClick={addCertification} className="self-start">
          <Plus size={15} /> Add Certification
        </Button>
      </CollapsibleReveal>
    </div>
  );
}
