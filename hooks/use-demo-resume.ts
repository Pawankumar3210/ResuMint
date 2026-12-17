"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useResume } from "./use-resume";
import { EMPTY_RESUME } from "@/constants/resume-defaults";
import { DEMO_RESUME } from "@/constants/demo-resume";
import type { Resume } from "@/types/resume";
import { demoLoadState } from "@/lib/programmatic-load-state";

// The order sections "fill in" on screen -- reads top-to-bottom the same
// way the resume paper itself is laid out, so it feels like the resume is
// being written in front of you rather than appearing all at once.
const FILL_ORDER: (keyof Resume)[] = [
  "personal",
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "languages",
  "declaration",
  "custom",
];

const STEP_DELAY_MS = 120;

export { demoLoadState };

export function useDemoResume() {
  const { resume, setResume } = useResume();
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const runIdRef = useRef(0);

  useEffect(
    () => () => {
      runIdRef.current += 1;
      demoLoadState.active = false;
    },
    []
  );

  const loadDemoResume = useCallback(async () => {
    const runId = ++runIdRef.current;
    setIsLoadingDemo(true);
    demoLoadState.active = true;

    try {
      // Preserve the active template only; the demo always previews its
      // own typography and density so first-time users see the intended
      // Computer Modern / Compact starting point.
      let building: Resume = {
        ...EMPTY_RESUME,
        template: resume.template,
        onePageFit: resume.onePageFit,
        classicFont: DEMO_RESUME.classicFont,
        modernFont: DEMO_RESUME.modernFont,
        density: DEMO_RESUME.density,
      };
      setResume(building);

      for (const key of FILL_ORDER) {
        if (runIdRef.current !== runId) return;
        // Intentional: this IS the staged reveal, each step must paint
        // before the next begins, so awaiting sequentially is correct here.
        await new Promise((resolve) => setTimeout(resolve, STEP_DELAY_MS));
        if (runIdRef.current !== runId) return;
        building = { ...building, [key]: DEMO_RESUME[key] };
        setResume(building);
      }
    } finally {
      if (runIdRef.current === runId) {
        // One more tick so BuilderHeader's percentage-watching effect
        // (triggered by the final setResume above) has already run and
        // observed demoLoadState.active === true before we clear it.
        await new Promise((resolve) => setTimeout(resolve, STEP_DELAY_MS));
        if (runIdRef.current === runId) {
          demoLoadState.active = false;
          setIsLoadingDemo(false);
        }
      }
    }
  }, [
    resume.template,
    resume.onePageFit,
    setResume,
  ]);

  return { loadDemoResume, isLoadingDemo };
}
