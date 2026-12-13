"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Check, Copy, Trash2, Plus, Pencil, Download, Upload } from "lucide-react";
import { useResume } from "@/hooks/use-resume";
import { useToast } from "@/hooks/use-toast";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import type { ResumeStore } from "@/types/resume-store";
import { MAX_RESUME_BACKUP_BYTES, parseResumeBackup } from "@/utils/resumeBackup";
import { cn } from "@/lib/utils";

const DROPDOWN_WIDTH = 288; // matches w-72 below
const VIEWPORT_MARGIN = 8;

export function ResumeSwitcher() {
  const {
    resumes,
    activeResumeId,
    switchResume,
    createResume,
    duplicateResume,
    renameResume,
    deleteResume,
    downloadBackup,
    restoreBackup,
  } = useResume();
  const { showToast } = useToast();

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<{ store: ResumeStore; fileName: string } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const triggerOriginRef = useRef<{ top: number; left: number } | null>(null);
  const menuId = useId();

  const activeResume = resumes.find((r) => r.id === activeResumeId);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setRenamingId(null);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  // Positioned via the trigger's own viewport rect + `position: fixed`,
  // and rendered through a portal straight onto <body> -- NOT as a plain
  // CSS-absolute child of the trigger. The builder panel that contains
  // this switcher has `overflow-hidden` (needed for its own rounded-
  // corner clipping around its internally scrolling section list), which
  // was silently clipping the dropdown's lower half whenever a plain
  // absolute-positioned child tried to overflow that panel's bounds.
  // Escaping via a portal is the standard fix -- CSS alone can't opt an
  // element out of an ancestor's overflow clipping.
  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    triggerOriginRef.current = { top: rect.top, left: rect.left };
    const left = Math.min(rect.left, window.innerWidth - DROPDOWN_WIDTH - VIEWPORT_MARGIN);
    setCoords({ top: rect.bottom + 6, left: Math.max(VIEWPORT_MARGIN, left) });
  }, [open]);

  useEffect(() => {
    if (!open || !coords) return;
    const frame = requestAnimationFrame(() => {
      const selected = dropdownRef.current?.querySelector<HTMLElement>(
        '[role="menuitemradio"][aria-checked="true"]'
      );
      const first = dropdownRef.current?.querySelector<HTMLElement>(
        '[role="menuitemradio"], [role="menuitem"]'
      );
      (selected ?? first)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, coords]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      close();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close(true);
    }
    // A scroll that moves the trigger would leave the fixed dropdown
    // behind. Scrolls elsewhere (including focus-induced and dialog
    // scroll-lock changes) leave it aligned, so keep the menu open.
    function handleScroll() {
      const rect = triggerRef.current?.getBoundingClientRect();
      const origin = triggerOriginRef.current;
      if (
        !rect ||
        !origin ||
        Math.abs(rect.top - origin.top) > 1 ||
        Math.abs(rect.left - origin.left) > 1
      ) {
        close();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, [open, close]);

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    const items = Array.from(
      dropdownRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]:not([disabled]), [role="menuitem"]:not([disabled])'
      ) ?? []
    );
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    if (event.key === "ArrowUp") nextIndex = currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = items.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      items[nextIndex].focus({ preventScroll: true });
    }
  };

  const commitRename = (id: string) => {
    renameResume(id, renameDraft);
    setRenamingId(null);
  };

  const handleBackup = () => {
    try {
      downloadBackup();
      showToast(`Backup of ${resumes.length} ${resumes.length === 1 ? "resume" : "resumes"} downloaded`, "success");
    } catch {
      showToast("Couldn't create the backup. Try again.", "error");
    }
    close();
  };

  const openRestorePicker = () => {
    close();
    backupInputRef.current?.click();
  };

  const handleRestoreFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_RESUME_BACKUP_BYTES) {
      showToast("That backup file is too large.", "error");
      return;
    }

    try {
      const store = parseResumeBackup(await file.text());
      setRestoreTarget({ store, fileName: file.name });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Couldn't read that backup file.", "error");
    }
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-label={`Resume list: ${activeResume?.name ?? "My Resume"}`}
        className="flex min-h-11 max-w-[130px] items-center gap-1.5 rounded-button border border-glass-border
                   bg-muted/50 px-3 py-2 text-sm font-medium text-foreground transition-all
                   hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
                   motion-safe:active:scale-[0.98]
                   sm:max-w-[180px]"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
        <span className="truncate">{activeResume?.name ?? "My Resume"}</span>
        <ChevronDown
          size={14}
          className={cn(
            "shrink-0 text-foreground-secondary transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={dropdownRef}
                id={menuId}
                role="menu"
                aria-label="Saved resumes"
                onKeyDown={handleMenuKeyDown}
                initial={{ opacity: 0, scale: 0.96, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: "fixed",
                  top: coords.top,
                  left: coords.left,
                  width: DROPDOWN_WIDTH,
                  transformOrigin: "top left",
                }}
                className="z-[60] rounded-input border border-border bg-popover p-1.5 text-popover-foreground shadow-2xl"
              >
                <div className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
                  {resumes.map((r) => {
                    const isActive = r.id === activeResumeId;
                    const isRenaming = renamingId === r.id;
                    return (
                      <div
                        key={r.id}
                        role="group"
                        aria-label={r.name}
                        className="group flex items-center gap-1 rounded-button transition-colors hover:bg-muted/60"
                      >
                        <AnimatePresence initial={false} mode="wait">
                          {isRenaming ? (
                            <motion.input
                              key="rename"
                              autoFocus
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => commitRename(r.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitRename(r.id);
                                if (e.key === "Escape") setRenamingId(null);
                              }}
                              className="my-0.5 flex-1 rounded-button bg-transparent px-2.5 py-1.5 text-sm
                                         text-foreground outline-none ring-1 ring-primary/50"
                            />
                          ) : (
                            <motion.button
                              key="display"
                              type="button"
                              role="menuitemradio"
                              aria-checked={isActive}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              onClick={() => {
                                switchResume(r.id);
                                close(true);
                              }}
                              className="flex min-h-10 flex-1 items-center gap-2 rounded-button px-2.5 py-1.5
                                         text-left text-sm text-foreground transition-colors active:bg-muted
                                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              <Check
                                size={13}
                                className={cn("shrink-0 text-primary", !isActive && "invisible")}
                                aria-hidden="true"
                              />
                              <span className="flex-1 truncate">{r.name}</span>
                            </motion.button>
                          )}
                        </AnimatePresence>

                        {!isRenaming && (
                          <div className="flex shrink-0 items-center gap-0.5 pr-1 opacity-45 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setRenamingId(r.id);
                                setRenameDraft(r.name);
                              }}
                              aria-label={`Rename ${r.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-button
                                         text-foreground-secondary transition-all hover:bg-muted hover:text-foreground
                                         motion-safe:active:scale-90
                                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => duplicateResume(r.id)}
                              aria-label={`Duplicate ${r.name}`}
                              className="flex h-9 w-9 items-center justify-center rounded-button
                                         text-foreground-secondary transition-all hover:bg-muted hover:text-foreground
                                         motion-safe:active:scale-90
                                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              <Copy size={12} />
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => setDeleteTarget({ id: r.id, name: r.name })}
                              disabled={resumes.length <= 1}
                              aria-label={`Delete ${r.name}`}
                              title={resumes.length <= 1 ? "Can't delete your only resume" : undefined}
                              className="flex h-9 w-9 items-center justify-center rounded-button
                                         text-foreground-secondary transition-all hover:bg-error/15 hover:text-error
                                         motion-safe:active:scale-90
                                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
                                         disabled:pointer-events-none disabled:opacity-30"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div role="separator" className="my-1.5 h-px bg-glass-border" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    createResume();
                    close(true);
                    showToast("New resume created", "success");
                  }}
                  className="flex min-h-10 w-full items-center gap-2 rounded-button px-2.5 py-1.5 text-left
                             text-sm font-medium text-primary transition-all hover:bg-muted
                             motion-safe:active:scale-[0.99]
                             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Plus size={14} /> New Resume
                </button>

                <div role="separator" className="my-1.5 h-px bg-glass-border" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleBackup}
                  className="flex min-h-10 w-full items-center gap-2 rounded-button px-2.5 py-1.5 text-left
                             text-sm text-foreground-secondary transition-all hover:bg-muted hover:text-foreground
                             motion-safe:active:scale-[0.99]
                             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Download size={14} /> Back up all resumes
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={openRestorePicker}
                  className="flex min-h-10 w-full items-center gap-2 rounded-button px-2.5 py-1.5 text-left
                             text-sm text-foreground-secondary transition-all hover:bg-muted hover:text-foreground
                             motion-safe:active:scale-[0.99]
                             focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Upload size={14} /> Restore from backup
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleRestoreFile}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteResume(deleteTarget.id);
          showToast(`"${deleteTarget.name}" deleted`);
        }}
        title="Delete this resume?"
        description={
          deleteTarget ? `"${deleteTarget.name}" will be permanently deleted. This can't be undone.` : ""
        }
        confirmLabel="Delete Resume"
      />

      <ConfirmDialog
        open={restoreTarget !== null}
        onClose={() => setRestoreTarget(null)}
        onConfirm={() => {
          if (!restoreTarget) return;
          restoreBackup(restoreTarget.store);
          showToast(
            `Backup restored with ${restoreTarget.store.resumes.length} ${
              restoreTarget.store.resumes.length === 1 ? "resume" : "resumes"
            }`,
            "success"
          );
          setRestoreTarget(null);
        }}
        title="Restore this backup?"
        description={
          restoreTarget
            ? `This replaces all ${resumes.length} ${
                resumes.length === 1 ? "resume" : "resumes"
              } on this device with ${restoreTarget.store.resumes.length} from "${restoreTarget.fileName}". This can't be undone.`
            : ""
        }
        confirmLabel="Restore Backup"
      />
    </div>
  );
}
