"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Loader2, ClipboardCopy, Check, FileCode, FileJson } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Button } from "@/components/ui/button";
import { useResume } from "@/hooks/use-resume";
import { useDownload } from "@/hooks/use-download";
import { useToast } from "@/hooks/use-toast";
import { downloadBlob, suggestedFilename } from "@/lib/download-file";
import { buildResumePlainText } from "@/utils/plainTextExport";
import { generateLatexResume } from "@/utils/latexExport";
import { downloadJsonResume } from "@/utils/jsonResume";
import type { ExportFormat, PageLayout } from "@/types/export";

export function DownloadDialog({
  open,
  onClose,
  onDownloaded,
  initialLayout = "one",
}: {
  open: boolean;
  onClose: () => void;
  onDownloaded: (filename: string) => void;
  initialLayout?: PageLayout;
}) {
  const { resume, resumes, activeResumeId } = useResume();
  const {
    download,
    isDownloading,
    error,
    pendingPageWarning,
    confirmPageOverflow,
    dismissPageOverflow,
  } = useDownload();
  const { showToast } = useToast();

  const activeResumeName = resumes.find((r) => r.id === activeResumeId)?.name ?? "My Resume";

  const [filename, setFilename] = useState(() => suggestedFilename(activeResumeName));
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [layout, setLayout] = useState<PageLayout>(initialLayout);
  const [justCopied, setJustCopied] = useState(false);
  const [pageWarningOpen, setPageWarningOpen] = useState(false);

  // Re-derive the suggested filename every time the dialog OPENS, so it
  // always reflects the resume's current name in the multi-resume
  // switcher at the moment you actually look at it -- re-deriving on
  // close (the previous approach) left the very first open after a
  // rename still showing the stale name, since that's before any close
  // had happened to trigger the refresh.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setFilename(suggestedFilename(activeResumeName));
      setLayout(initialLayout);
    }
  }

  const handleDownload = async () => {
    const result = await download({ filename, format, layout });
    if (result.ok) {
      onDownloaded(`${filename.trim() || "Resume"}.${format}`);
    } else if (result.requiresConfirmation) {
      setPageWarningOpen(true);
    }
  };

  const handleClose = () => {
    setPageWarningOpen(false);
    dismissPageOverflow();
    onClose();
  };

  const handleConfirmPageOverflow = () => {
    const result = confirmPageOverflow();
    setPageWarningOpen(false);
    if (result) onDownloaded(result.filename);
  };

  const handleCopyText = async () => {
    const text = buildResumePlainText(resume);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API unavailable or permission denied (e.g. an older
      // browser, or a non-HTTPS context) -- fall back to the classic
      // selection-based copy, which works without any special permission.
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
      } catch {
        showToast("Couldn't copy automatically -- please select and copy manually.", "error");
        document.body.removeChild(textarea);
        return;
      }
      document.body.removeChild(textarea);
    }
    setJustCopied(true);
    showToast("Resume copied as plain text", "success");
    setTimeout(() => setJustCopied(false), 2000);
  };

  const handleDownloadLatex = () => {
    try {
      const tex = generateLatexResume(resume, layout);
      const blob = new Blob([tex], { type: "text/x-tex;charset=utf-8" });
      const name = `${filename.trim() || "Resume"}.tex`;
      downloadBlob(blob, name);
      showToast("LaTeX (.tex) exported successfully", "success");
      onDownloaded(name);
    } catch {
      showToast("Failed to export LaTeX file", "error");
    }
  };

  const handleDownloadJson = () => {
    try {
      const safeName = filename.trim() || "Resume";
      downloadJsonResume(resume, safeName);
      showToast("JSON Resume exported successfully", "success");
      onDownloaded(`${safeName}.json`);
    } catch {
      showToast("Failed to export JSON file", "error");
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Download Resume"
      overlayClassName="z-[60]"
    >
      <h2 className="mb-1 text-lg font-semibold tracking-tight text-foreground">Download Resume</h2>
      <p className="mb-6 text-sm text-foreground-secondary">
        Choose a filename and format for your resume.
      </p>

      <div className="flex flex-col gap-5">
        <Input
          label="Name your file as you wish!"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          hint={`Will be saved as "${filename.trim() || "Resume"}.${format}"`}
        />

        <SegmentedControl
          label="Format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "pdf", label: "PDF" },
            { value: "docx", label: "DOCX" },
          ]}
        />

        <div>
          <SegmentedControl
            label="Pages"
            value={layout}
            onChange={setLayout}
            options={[
              { value: "one", label: "One Page" },
              { value: "two", label: "Two Pages" },
            ]}
          />
          <p className="mt-2 text-xs text-foreground-secondary">
            We check the PDF before downloading and ask before adding extra pages.
          </p>
        </div>

        {error && <p className="text-sm text-error">{error}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-glass-border pt-3">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={handleCopyText} title="Copy resume as plain text">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={justCopied ? "copied" : "copy"}
                  initial={{ opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.14 }}
                  className="flex items-center gap-1.5"
                >
                  {justCopied ? (
                    <>
                      <Check size={13} /> Copied
                    </>
                  ) : (
                    <>
                      <ClipboardCopy size={13} /> Copy as Text
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDownloadLatex} title="Export Overleaf-compatible LaTeX (.tex)">
              <FileCode size={13} /> LaTeX (.tex)
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDownloadJson} title="Export open-standard JSON Resume (.json)">
              <FileJson size={13} /> JSON (.json)
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={handleClose} disabled={isDownloading}>
              Cancel
            </Button>
            <Button onClick={handleDownload} disabled={isDownloading}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDownloading ? "generating" : "download"}
                  initial={{ opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.14 }}
                  className="flex items-center gap-1.5"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Generating...
                    </>
                  ) : (
                    <>
                      <Download size={15} /> Download
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pageWarningOpen && pendingPageWarning !== null}
        onClose={() => {
          setPageWarningOpen(false);
          dismissPageOverflow();
        }}
        onConfirm={handleConfirmPageOverflow}
        overlayClassName="z-[70]"
        title="This resume needs extra pages"
        description={
          pendingPageWarning
            ? `The generated PDF is ${pendingPageWarning.pageCount} ${
                pendingPageWarning.pageCount === 1 ? "page" : "pages"
              }, but you selected ${pendingPageWarning.pageLimit} ${
                pendingPageWarning.pageLimit === 1 ? "page" : "pages"
              }. Download it anyway, or cancel and choose Two Pages.`
            : ""
        }
        confirmLabel="Download Anyway"
      />
    </Dialog>
  );
}
