"use client";

import { useState } from "react";
import { SITE } from "@/constants/site";
import { TeamDialog } from "@/components/dialogs/team-dialog";

export function Footer() {
  const [teamOpen, setTeamOpen] = useState(false);

  return (
    <footer className="relative mt-auto pt-14 pb-14 text-center">
      <div aria-hidden="true" className="footer-dots" />
      <div className="relative mx-auto max-w-lg px-6">
        <p className="footer-neon-glow text-[1.05rem] leading-[1.5rem] font-medium text-foreground">
          Built with Purpose. Preserved for Excellence.
        </p>
        <p className="mt-2 text-[0.9rem] leading-[1.2rem] text-foreground-secondary">
          Built, Tested &amp; Optimized by{" "}
          <button type="button" onClick={() => setTeamOpen(true)} className="footer-team-glow">
            {SITE.builtBy}
          </button>
          .
        </p>
      </div>

      <TeamDialog open={teamOpen} onClose={() => setTeamOpen(false)} />
    </footer>
  );
}
