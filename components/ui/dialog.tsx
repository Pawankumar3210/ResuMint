"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

let openDialogCount = 0;
let originalBodyOverflow = "";
const dialogStack: string[] = [];
const dialogPanels = new Map<string, HTMLElement>();

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  /** Extra classes for the full-screen overlay wrapper, e.g. a higher
   *  z-index when one dialog must open above another. */
  overlayClassName?: string;
  /** Extra classes for the backdrop scrim itself, e.g. a lighter dim
   *  when a nested dialog should keep its parent dialog visible. */
  backdropClassName?: string;
  /** Skips the default solid panel skin + padding, so the caller can
   *  fully control the panel's appearance (e.g. a custom-branded card
   *  that should look the same regardless of the site's light/dark
   *  theme). Structural behavior (focus trap, escape, backdrop, portal,
   *  animation) is unchanged either way. */
  unstyled?: boolean;
  /** Hides the built-in close button, for a caller supplying its own
   *  (e.g. styled to match a custom-branded panel rather than the
   *  theme-token-based default, which wouldn't read correctly against
   *  a panel that's intentionally always-dark or always-light). */
  hideCloseButton?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
  overlayClassName,
  backdropClassName,
  unstyled = false,
  hideCloseButton = false,
}: DialogProps) {
  const prefersReducedMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const dialogId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    dialogStack.push(dialogId);
    if (panelRef.current) dialogPanels.set(dialogId, panelRef.current);
    openDialogCount += 1;
    if (openDialogCount === 1) {
      originalBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }

    const onKeyDown = (e: KeyboardEvent) => {
      // Only the topmost dialog reacts to keyboard shortcuts. Otherwise
      // Escape in a nested confirmation would close both dialogs.
      if (dialogStack[dialogStack.length - 1] !== dialogId) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;

      // Basic focus trap: cycle Tab/Shift+Tab within the dialog's
      // focusable elements so background content is never reachable
      // while the dialog is open.
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (active === panelRef.current || !panelRef.current.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const stackIndex = dialogStack.lastIndexOf(dialogId);
      if (stackIndex >= 0) dialogStack.splice(stackIndex, 1);
      dialogPanels.delete(dialogId);
      openDialogCount = Math.max(0, openDialogCount - 1);
      if (openDialogCount === 0) {
        document.body.style.overflow = originalBodyOverflow;
      }

      const previous = previouslyFocusedRef.current;
      const canRestorePrevious =
        previous &&
        previous.isConnected &&
        previous !== document.body &&
        !(previous instanceof HTMLButtonElement && previous.disabled);
      if (canRestorePrevious) {
        previous.focus({ preventScroll: true });
        return;
      }

      const topDialogId = dialogStack[dialogStack.length - 1];
      dialogPanels.get(topDialogId)?.focus({ preventScroll: true });
    };
  }, [open, dialogId]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className={cn(
            "fixed inset-0 z-50 flex items-center justify-center p-4",
            overlayClassName
          )}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <div
            className={cn("absolute inset-0 bg-background/75 backdrop-blur-md", backdropClassName)}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.955, y: 18 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.965, y: 12 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.12, ease: "easeOut" }
                : { type: "spring", stiffness: 420, damping: 34, mass: 0.8 }
            }
            className={cn(
              "relative w-full max-w-md rounded-dialog shadow-2xl outline-none",
              // Solid bg-popover, not glass-surface: this panel sits over
              // an already-blurred, translucent backdrop (see the
              // absolute div above) -- stacking a SECOND translucent
              // glass layer on top of that made the whole dialog read as
              // washed-out and low-contrast in both themes (worst in
              // light mode, where a cream-tinted glass panel over a
              // cream-tinted blurred backdrop nearly disappeared into
              // the page). A solid, fully opaque panel reads clearly
              // against the blurred backdrop in either theme.
              !unstyled && "bg-popover text-popover-foreground border border-glass-border p-6",
              className
            )}
          >
            {!hideCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-button text-foreground-secondary transition-[color,background-color,transform] duration-200 hover:bg-muted hover:text-foreground motion-safe:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X size={16} />
              </button>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
