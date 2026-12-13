"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

/** lucide-react dropped brand icons, so this is a small inline glyph
 *  instead -- inherits currentColor to match each member's pill color. */
function LinkedInGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.03-1.85-3.03-1.85 0-2.14 1.45-2.14 2.94v5.66H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45Z" />
    </svg>
  );
}

interface TeamMember {
  name: string;
  linkedin: string;
}

const TEAM_MEMBERS: TeamMember[] = [
  {
    name: "Pawan Kumar G",
    linkedin: "https://www.linkedin.com/in/pawan-kumar-g/",
  },
  {
    name: "Keerthana D",
    linkedin: "https://www.linkedin.com/in/keerthana-d-653313398",
  },
  {
    name: "Poorvi V Bharadwaj",
    linkedin: "https://www.linkedin.com/in/poorvi-v-bharadwaj-603837391",
  },
  {
    name: "Poorvika MJ",
    linkedin: "https://www.linkedin.com/in/poorvika-mj-aba066392/",
  },
];

export function TeamDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Team Udbhav"
      unstyled
      hideCloseButton
      className="team-dialog-card max-w-[480px] overflow-hidden rounded-[24px] p-0"
    >
      <button type="button" onClick={onClose} aria-label="Close" className="team-dialog-close">
        <X size={15} />
      </button>

      <div className="relative z-10">
        <div className="flex flex-col items-center px-6 pb-5 pt-9">
          <div className="team-dialog-emblem">
            <span className="team-dialog-halo" aria-hidden="true" />
            <div className="team-dialog-logo-ring">
              <Image
                src="/team-udbhav-badge.png"
                alt="Team Udbhav"
                width={72}
                height={72}
                className="h-[72px] w-[72px] object-cover"
              />
            </div>
          </div>

          <h2 className="team-dialog-title mt-5">Team Udbhav</h2>
          <p className="team-dialog-subtitle mt-2">The Architects of ResuMint</p>
          <span className="team-dialog-rule" aria-hidden="true" />
        </div>

        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
          }}
          role="list"
          aria-label="Team Udbhav members"
          className="team-dialog-list"
        >
          {TEAM_MEMBERS.map((member) => (
            <motion.div
              key={member.name}
              role="listitem"
              variants={{
                hidden: { opacity: 0, y: 6 },
                visible: { opacity: 1, y: 0 },
              }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="team-member-row"
            >
              <span className="team-member-name">{member.name}</span>
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${member.name} on LinkedIn`}
                className="team-member-link"
              >
                <LinkedInGlyph size={11} /> LinkedIn
                <ArrowUpRight size={12} className="team-member-arrow" aria-hidden="true" />
              </a>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </Dialog>
  );
}
