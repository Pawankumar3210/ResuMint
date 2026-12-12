"use client";

/**
 * SharedResumeLoader
 *
 * Mounts in the main layout / page. Subscribes to window.location.hash
 * using useSyncExternalStore for clean, reactive zero-backend resume sharing.
 * If a valid encoded resume payload is found, prompts the user to save it
 * as a new resume or explicitly replace the currently open one.
 */
import { useState, useMemo, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Share2, X, Plus, RefreshCw } from "lucide-react";
import { decodeResumeFromHash } from "@/utils/shareResume";
import { mergeResumeWithDefaults, EMPTY_RESUME } from "@/constants/resume-defaults";
import { useResume } from "@/hooks/use-resume";
import { useToast } from "@/hooks/use-toast";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getHashSnapshot(): string {
  return typeof window !== "undefined" ? window.location.hash : "";
}

function getServerSnapshot(): string {
  return "";
}

function clearShareHash() {
  if (typeof window !== "undefined") {
    history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}

export function SharedResumeLoader() {
  const { setResume, createResumeFrom } = useResume();
  const { showToast } = useToast();
  const [dismissedHash, setDismissedHash] = useState<string | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);

  const hash = useSyncExternalStore(subscribeToHash, getHashSnapshot, getServerSnapshot);

  const sharedResume = useMemo(() => {
    if (!hash) return null;
    const parsed = decodeResumeFromHash(hash);
    return parsed ? mergeResumeWithDefaults(parsed, EMPTY_RESUME) : null;
  }, [hash]);

  const dismissed = Boolean(hash) && dismissedHash === hash;
  if (!sharedResume || dismissed) return null;

  const candidateName = sharedResume.personal?.fullName?.trim() || "Shared Resume";

  const handleSaveAsNew = () => {
    createResumeFrom(sharedResume, candidateName);
    clearShareHash();
    showToast(`Saved "${candidateName}" as a new resume`, "success");
    setDismissedHash(hash);
  };

  const handleReplace = () => {
    setResume(sharedResume);
    clearShareHash();
    showToast(`Replaced the current resume with "${candidateName}"`, "success");
    setReplaceOpen(false);
    setDismissedHash(hash);
  };

  const handleDismiss = () => {
    clearShareHash();
    setDismissedHash(hash);
  };

  return (
    <>
      <AnimatePresence>
        {(!dismissed || replaceOpen) && (
          <motion.div
            role="region"
            aria-label="Shared resume detected"
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            className="fixed inset-x-4 top-4 z-[9999] mx-auto max-w-lg rounded-2xl border border-primary/40 bg-popover/95 p-3.5 shadow-2xl backdrop-blur-md sm:p-4"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-xs">
                <Share2 size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold tracking-tight text-foreground">
                  Shared Resume Detected
                </p>
                <p className="text-xs text-foreground-secondary">
                  <span className="font-medium text-foreground">{candidateName}</span> is ready to
                  save. Adding it will keep every resume you already have.
                </p>
              </div>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss shared resume banner"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 pl-[52px]">
              <button
                type="button"
                onClick={handleSaveAsNew}
                className="flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-transform hover:opacity-90 motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Plus size={14} />
                Save as new
              </button>
              <button
                type="button"
                onClick={() => setReplaceOpen(true)}
                className="flex min-h-10 items-center gap-1.5 rounded-lg border border-glass-border px-3.5 py-2 text-xs font-medium text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <RefreshCw size={13} />
                Replace current
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={replaceOpen}
        onClose={() => setReplaceOpen(false)}
        onConfirm={handleReplace}
        title="Replace the current resume?"
        description={`This overwrites the resume currently open in the editor with "${candidateName}". Your other saved resumes stay untouched.`}
        confirmLabel="Replace Current"
      />
    </>
  );
}
