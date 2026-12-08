export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_IMPORT_PDF_PAGES = 20;
export const MAX_IMPORT_TEXT_CHARACTERS = 300_000;

export class ResumeImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeImportError";
  }
}

export function assertImportFileSize(file: Pick<File, "size">): void {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new ResumeImportError(
      "That file is larger than 10 MB. Please choose a smaller PDF, DOCX, or JSON file."
    );
  }
}

export function assertPdfPageLimit(pageCount: number): void {
  if (pageCount > MAX_IMPORT_PDF_PAGES) {
    throw new ResumeImportError(
      `That PDF has ${pageCount} pages. Please import a resume of ${MAX_IMPORT_PDF_PAGES} pages or fewer.`
    );
  }
}

export function assertTextLength(characterCount: number): void {
  if (characterCount > MAX_IMPORT_TEXT_CHARACTERS) {
    throw new ResumeImportError(
      "That file contains too much text to import safely. Please use a shorter resume."
    );
  }
}

export function getImportErrorMessage(error: unknown): string {
  if (error instanceof ResumeImportError) return error.message;
  if (error instanceof Error && error.message) {
    if (error.message === "Unsupported file type") {
      return "Please choose a PDF, DOCX, or JSON Resume file.";
    }
  }
  return "Unable to import this resume. Please try another PDF, DOCX, or JSON file.";
}
