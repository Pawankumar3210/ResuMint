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

const DROPDOWN_WIDTH = 320;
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
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
    transformOrigin: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<{ store: ResumeStore; fileName: string } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuScrollRef = useRef<HTMLDivElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const positionedFrameRef = useRef<number | null>(null);
  const focusedOnceRef = useRef(false);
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
  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight;

    // The trigger scrolled out of view: leaving a detached fixed menu on
    // screen would be worse than closing it.
    if (rect.bottom < 0 || rect.top > viewportHeight) {
      close();
      return;
    }

    const width = Math.min(
      DROPDOWN_WIDTH,
      viewportWidth - VIEWPORT_MARGIN * 2
    );
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(rect.left, viewportWidth - width - VIEWPORT_MARGIN)
    );

    const gap = 6;
    const spaceBelow = viewportHeight - rect.bottom - gap - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - gap - VIEWPORT_MARGIN;
    const openAbove = spaceBelow < 260 && spaceAbove > spaceBelow;
    const available = Math.max(0, openAbove ? spaceAbove : spaceBelow);

    // On very short screens neither side has room for a useful dropdown.
    // Fall back to a viewport-sized sheet instead of an unreadable sliver.
    if (available < 180) {
      setCoords({
        top: VIEWPORT_MARGIN,
        bottom: undefined,
        left: VIEWPORT_MARGIN,
        width: Math.max(0, viewportWidth - VIEWPORT_MARGIN * 2),
        maxHeight: Math.max(0, viewportHeight - VIEWPORT_MARGIN * 2),
        transformOrigin: "top left",
      });
      return;
    }

    setCoords({
      top: openAbove ? undefined : rect.bottom + gap,
      bottom: openAbove ? viewportHeight - rect.top + gap : undefined,
      left,
      width,
      maxHeight: Math.min(520, available),
      transformOrigin: openAbove ? "bottom left" : "top left",
    });
  }, [close]);

  useEffect(() => {
    if (!open) {
      focusedOnceRef.current = false;
      return;
    }

    positionMenu();

    function schedulePosition() {
      if (positionedFrameRef.current !== null) return;
      // Two frames: a viewport resize can reflow the header after the
      // resize event's first frame, so measure again once layout settles.
      positionedFrameRef.current = requestAnimationFrame(() => {
        positionedFrameRef.current = requestAnimationFrame(() => {
          positionedFrameRef.current = null;
          positionMenu();
        });
      });
    }

    function handleScroll(event: Event) {
      // Scrolling the menu's own resume list must never move or close it.
      if (dropdownRef.current?.contains(event.target as Node)) return;
      schedulePosition();
    }

    function handleViewportChange() {
      schedulePosition();
    }

    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleViewportChange);
    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener("resize", handleViewportChange);
    visualViewport?.addEventListener("scroll", handleViewportChange);

    return () => {
      if (positionedFrameRef.current !== null) {
        cancelAnimationFrame(positionedFrameRef.current);
        positionedFrameRef.current = null;
      }
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleViewportChange);
      visualViewport?.removeEventListener("resize", handleViewportChange);
      visualViewport?.removeEventListener("scroll", handleViewportChange);
    };
  }, [open, positionMenu]);

  const revealActiveResume = useCallback(() => {
    const selected = dropdownRef.current?.querySelector<HTMLElement>(
      '[role="menuitemradio"][aria-checked="true"]'
    );
    const scroller = menuScrollRef.current;
    if (!selected || !scroller) return;

    // Focus without scrolling the page, then bring the active resume
    // into the menu's own viewport if it is further down the list.
    const scrollerRect = scroller.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    if (selectedRect.top < scrollerRect.top) {
      scroller.scrollTop -= scrollerRect.top - selectedRect.top;
    } else if (selectedRect.bottom > scrollerRect.bottom) {
      scroller.scrollTop += selectedRect.bottom - scrollerRect.bottom;
    }
  }, []);

  useEffect(() => {
    if (!open || !coords || focusedOnceRef.current) return;
    focusedOnceRef.current = true;

    const frame = requestAnimationFrame(() => {
      const selected = dropdownRef.current?.querySelector<HTMLElement>(
        '[role="menuitemradio"][aria-checked="true"]'
      );
      const first = dropdownRef.current?.querySelector<HTMLElement>(
        '[role="menuitemradio"], [role="menuitem"]'
      );
      (selected ?? first)?.focus({ preventScroll: true });
      revealActiveResume();
    });

    return () => cancelAnimationFrame(frame);
  }, [open, coords, revealActiveResume]);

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

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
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
        title={activeResume?.name ?? "My Resume"}
        className="flex min-h-11 max-w-[130px] items-center gap-1.5 rounded-button border border-glass-border
                   bg-muted/50 px-2 py-2 text-sm font-medium text-foreground transition-all
                   hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary
                   motion-safe:active:scale-[0.98]
                   @min-[470px]:px-3 sm:max-w-[180px]"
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
                onAnimationComplete={revealActiveResume}
                style={{
                  position: "fixed",
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  maxHeight: coords.maxHeight,
                  transformOrigin: coords.transformOrigin,
                }}
                className="z-[60] flex flex-col overflow-hidden rounded-input border border-border bg-popover text-popover-foreground shadow-2xl"
              >
                <div
                  ref={menuScrollRef}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
                >
                  <div className="flex flex-col gap-0.5">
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
                              title={r.name}
                              className="flex min-h-10 flex-1 items-start gap-2 rounded-button px-2.5 py-1.5
                                         text-left text-sm text-foreground transition-colors active:bg-muted
                                         focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              <Check
                                size={13}
                                className={cn("mt-0.5 shrink-0 text-primary", !isActive && "invisible")}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">
                                {r.name}
                              </span>
                            </motion.button>
                          )}
                        </AnimatePresence>

                        {!isRenaming && (
                          <div className="mt-0.5 flex shrink-0 items-center gap-0.5 pr-1 opacity-45 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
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
                </div>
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
