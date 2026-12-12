import { expect, test } from "@playwright/test";
import LZString from "lz-string";

function shareHash(personal: Record<string, string>): string {
  const payload = JSON.stringify({ personal });
  return `#data=${LZString.compressToEncodedURIComponent(payload)}`;
}

async function waitForBuilder(page: import("@playwright/test").Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Resume Builder" })).toBeVisible();
}

async function openResumeMenu(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /Resume list:/ }).click();
  await expect(page.getByRole("menu", { name: "Saved resumes" })).toBeVisible();
}

test("builder and lazy PDF export work offline after the service worker is ready", async ({
  page,
  context,
}) => {
  await waitForBuilder(page);

  await page.waitForFunction(async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    return Boolean(navigator.serviceWorker.controller);
  });

  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    const key = keys.find((candidate) => candidate.startsWith("resumint-"));
    if (!key) return false;
    const cache = await caches.open(key);
    return (await cache.keys()).length > 100;
  });

  await page.getByRole("button", { name: /Appearance settings/ }).click();
  await page.getByRole("button", { name: /Computer Modern/ }).click();
  await page.keyboard.press("Escape");

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resume Builder" })).toBeVisible();

  await page.getByRole("button", { name: "Download resume" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await expect(await download).toHaveProperty("suggestedFilename");
});

test("backup captures every resume and restore brings a deleted resume back", async ({ page }, testInfo) => {
  await waitForBuilder(page);

  await openResumeMenu(page);
  await page.getByRole("menuitem", { name: "New Resume" }).click();
  await expect(page.getByRole("button", { name: "Resume list: Resume 2" })).toBeVisible();

  await openResumeMenu(page);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Back up all resumes" }).click();
  const backup = await downloadPromise;
  const backupPath = testInfo.outputPath("resumes.json");
  await backup.saveAs(backupPath);

  await openResumeMenu(page);
  await page.getByRole("menuitem", { name: "Delete Resume 2" }).click();
  await page.getByRole("dialog", { name: "Delete this resume?" }).getByRole("button", { name: "Delete Resume" }).click();
  await expect(page.getByRole("button", { name: "Resume list: My Resume" })).toBeVisible();

  await page.locator('input[type="file"][accept=".json,application/json"]').setInputFiles(backupPath);
  await expect(page.getByRole("dialog", { name: "Restore this backup?" })).toBeVisible();
  await page.getByRole("button", { name: "Restore Backup" }).click();
  await openResumeMenu(page);
  await expect(page.getByRole("menuitemradio", { name: /Resume 2/ })).toBeVisible();
});

test("shared resume saves as new by default and only replaces after confirmation", async ({ page }) => {
  await page.goto(`/${shareHash({ fullName: "Shared Person", email: "shared@example.com" })}`);
  await expect(page.getByRole("region", { name: "Shared resume detected" })).toBeVisible();

  await page.getByRole("button", { name: "Save as new" }).click();
  await expect(page.getByRole("region", { name: "Shared resume detected" })).toBeHidden();
  await openResumeMenu(page);
  await expect(page.getByRole("menuitemradio", { name: "Shared Person" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await expect(page.getByRole("menuitemradio", { name: "My Resume" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto(`/${shareHash({ fullName: "Replacement Person", email: "replace@example.com" })}`);
  await expect(page.getByRole("region", { name: "Shared resume detected" })).toBeVisible();
  await page.getByRole("button", { name: "Replace current" }).click();
  await page.getByRole("dialog", { name: "Replace the current resume?" }).getByRole("button", { name: "Replace Current" }).click();
  await expect(page.getByRole("region", { name: "Shared resume detected" })).toBeHidden();

  await openResumeMenu(page);
  await expect(page.getByRole("menuitemradio", { name: "Shared Person" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await expect(page.getByRole("menuitemradio", { name: "My Resume" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Full Name")).toHaveValue("Replacement Person");
});

test("resume menu supports keyboard navigation and returns focus after Escape", async ({ page }) => {
  await waitForBuilder(page);
  const trigger = page.getByRole("button", { name: /Resume list:/ });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menu", { name: "Saved resumes" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("dialog restores focus and body scroll after closing", async ({ page }) => {
  await waitForBuilder(page);
  const downloadButton = page.getByRole("button", { name: "Download resume" });
  await downloadButton.click();
  await expect(page.getByRole("dialog", { name: "Download Resume" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Close dialog" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(downloadButton).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("ATS Insights and A4 preview release page scroll after closing", async ({ page }) => {
  await waitForBuilder(page);

  const atsButton = page.getByRole("button", { name: "Open ATS Insights" });
  await atsButton.click();
  const atsDialog = page.getByRole("dialog", { name: "ATS Insights" });
  await expect(atsDialog).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await page.keyboard.press("Escape");
  await expect(atsDialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");

  const previewButton = page.getByRole("button", { name: "Preview exact A4 pages" });
  await previewButton.click();
  const previewDialog = page.getByRole("dialog", { name: "Resume A4 preview" });
  await expect(previewDialog).toBeVisible();
  await expect(previewDialog.locator('canvas[aria-label="Resume page 1"]')).toBeVisible({
    timeout: 20_000,
  });
  await expect(previewDialog.getByRole("radio", { name: "One page" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await expect(previewDialog.getByRole("radio", { name: "Compact" })).toBeEnabled();
  await expect(previewDialog.getByRole("radio", { name: "Compact" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await previewDialog.getByRole("radio", { name: "Standard" }).click();
  await expect(previewDialog.getByRole("radio", { name: "Two pages" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await expect(previewDialog.getByRole("radio", { name: "Standard" })).toHaveAttribute(
    "aria-checked",
    "true"
  );
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await page.keyboard.press("Escape");
  await expect(previewDialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");

  // Reopening should reuse the cached PDF and still release the lock.
  await previewButton.click();
  await expect(previewDialog.locator('canvas[aria-label="Resume page 1"]')).toBeVisible({
    timeout: 20_000,
  });
  await page.keyboard.press("Escape");
  await expect(previewDialog).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("oversized imports are rejected before parsing", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Import resume" }).click();
  await page.locator('input[type="file"][accept=".pdf,.docx,.json"]').setInputFiles({
    name: "oversized.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await expect(page.getByText(/larger than 10 MB/)).toBeVisible();
});

test("PDF page overflow is explained and requires explicit confirmation", async ({ page }) => {
  await page.addInitScript(() => {
    const description =
      "Built and shipped a production feature used by thousands of people, reducing page load time by 35% and improving accessibility across the product.";
    const experience = Array.from({ length: 18 }, (_, index) => ({
      id: `entry-${index}`,
      type: "Internship",
      organization: `Example Organization ${index + 1}`,
      role: "Software Engineering Intern",
      location: "Bengaluru, India",
      description: Array.from({ length: 4 }, () => description).join("\n"),
      bullets: true,
      startMonth: "Jan",
      startYear: "2024",
      endMonth: "Jun",
      endYear: "2025",
      current: false,
    }));
    const store = {
      resumes: [
        {
          id: "long",
          name: "Long Resume",
          updatedAt: Date.now(),
          data: {
            personal: {
              fullName: "Long Resume",
              email: "long@example.com",
              phone: "+91 99999 99999",
              location: "Bengaluru, India",
              linkedin: "",
              github: "",
              portfolio: "",
              codingProfile: "",
            },
            summary: {
              title: "Professional Summary",
              text: Array.from({ length: 4 }, () => description).join(" "),
            },
            experience,
          },
        },
      ],
      activeId: "long",
    };
    localStorage.setItem("resumint:resume-store", JSON.stringify(store));
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Resume Builder" })).toBeVisible();
  await page.getByRole("button", { name: "Download resume" }).click();
  await page.getByRole("button", { name: "Download", exact: true }).click();

  const warning = page.getByRole("dialog", { name: "This resume needs extra pages" });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("Download it anyway");

  await page.keyboard.press("Escape");
  await expect(warning).toBeHidden();
  const downloadDialog = page.getByRole("dialog", { name: "Download Resume" });
  await expect(downloadDialog).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await expect(downloadDialog).toBeFocused();

  const pdfDownload = downloadDialog.getByRole("button", { name: "Download", exact: true });
  await pdfDownload.click();
  await expect(warning).toBeVisible();
  const download = page.waitForEvent("download");
  await warning.getByRole("button", { name: "Download Anyway" }).click();
  await download;
});

test("coding profile is optional and appears in the contact line", async ({ page }) => {
  await waitForBuilder(page);

  const field = page.getByLabel(/^Coding Profile/);
  const preview = page.locator("article");

  await expect(field).toBeVisible();
  await field.fill("leetcode.com/u/example");
  await expect(preview.getByText("leetcode.com/u/example", { exact: true })).toBeVisible();

  await field.fill("");
  await expect(preview.getByText("leetcode.com/u/example", { exact: true })).toHaveCount(0);
});

test("import keeps every builder section available but hides empty sections from the preview", async ({ page }) => {
  await waitForBuilder(page);

  await page.getByRole("button", { name: "Import resume" }).click();
  await page.locator('input[type="file"][accept=".pdf,.docx,.json"]').setInputFiles({
    name: "resume.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        basics: { name: "Import Example", email: "import@example.com" },
        work: [{ name: "Example Company", position: "Software Engineer", startDate: "2024-01" }],
      })
    ),
  });

  await expect(page.getByRole("button", { name: "Confirm Import" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm Import" }).click();

  await expect(page.locator("#accordion-trigger-summary")).toBeVisible();
  await expect(page.locator("#accordion-trigger-languages")).toBeVisible();
  await expect(page.locator("#accordion-trigger-custom2")).toBeVisible();
  await expect(page.locator("article h2", { hasText: "Professional Summary" })).toHaveCount(0);
  await expect(page.locator("article h2", { hasText: "Languages" })).toHaveCount(0);
  await expect(page.locator("article h2", { hasText: "Projects" })).toHaveCount(0);
});
