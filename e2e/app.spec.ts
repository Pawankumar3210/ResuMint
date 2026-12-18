import { expect, test } from "@playwright/test";
import LZString from "lz-string";

const SAMPLE_JOB_DESCRIPTION = `Job Title: Software Engineer
We are hiring a Software Engineer to build accessible web applications.
Requirements:
- Experience with React, TypeScript, JavaScript, and Node.js
- Familiarity with PostgreSQL, Git, Docker, and AWS
- Strong communication and problem-solving skills
Responsibilities:
- Build and test user interfaces with Playwright
- Collaborate with designers and backend engineers
Bachelor's degree in Computer Science preferred.`;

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

test("resume menu keeps long names readable and open while scrolling", async ({ page }) => {
  const longName =
    "My Resume — Senior Full Stack Software Engineer, Platform Infrastructure and Developer Experience";
  const names = [
    ...Array.from({ length: 9 }, (_, index) => `Resume ${index + 1}`),
    longName,
  ];
  await page.setViewportSize({ width: 390, height: 420 });
  await page.addInitScript(
    ({ resumeNames }) => {
      localStorage.setItem(
        "resumint:resume-store",
        JSON.stringify({
          resumes: resumeNames.map((name, index) => ({
            id: `menu-resume-${index}`,
            name,
            updatedAt: Date.now(),
            data: {},
          })),
          activeId: "menu-resume-9",
        })
      );
    },
    { resumeNames: names }
  );

  await waitForBuilder(page);
  await openResumeMenu(page);

  const menu = page.getByRole("menu", { name: "Saved resumes" });
  const longItem = page.getByRole("menuitemradio", { name: longName, exact: true });
  await expect(longItem).toBeVisible();
  await expect(longItem).toHaveAttribute("title", longName);
  expect(
    await longItem.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1
    )
  ).toBe(true);

  await menu.hover();
  await page.mouse.wheel(0, -600);
  await expect(menu).toBeVisible();
  const menuBox = await menu.boundingBox();
  expect(menuBox).not.toBeNull();
  expect((menuBox?.y ?? 0) + (menuBox?.height ?? 0)).toBeLessThanOrEqual(420);

  await page.setViewportSize({ width: 390, height: 330 });
  await expect
    .poll(async () => {
      const resizedBox = await menu.boundingBox();
      return resizedBox
        ? resizedBox.y >= 0 && resizedBox.y + resizedBox.height <= 330
        : false;
    })
    .toBe(true);
  await expect(menu).toBeVisible();
});

test("Computer Modern defaults apply to both templates and the live preview fits its panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForBuilder(page);

  const paper = page.locator(".resume-paper");
  const previewMetrics = () =>
    page.evaluate(() => {
      const paperEl = document.querySelector(".resume-paper");
      const outer = paperEl?.closest(".resume-scale-outer");
      const scroller = outer?.parentElement;
      if (!paperEl || !outer || !scroller) return null;
      const paperRect = paperEl.getBoundingClientRect();
      const outerRect = outer.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      return {
        outerWidth: outerRect.width,
        paperLeft: paperRect.left,
        paperRight: paperRect.right,
        scrollerLeft: scrollerRect.left,
        scrollerRight: scrollerRect.right,
        clientWidth: scroller.clientWidth,
        scrollWidth: scroller.scrollWidth,
      };
    });

  for (const template of ["Classic", "Modern"] as const) {
    await page.getByRole("radio", { name: template, exact: true }).click();
    await expect(paper).toHaveCSS("font-family", /CMU Serif/);
    await expect.poll(async () => {
      const metrics = await previewMetrics();
      if (!metrics) return null;
      return {
        fitsWidth:
          metrics.scrollWidth <= metrics.clientWidth + 1 &&
          metrics.paperLeft >= metrics.scrollerLeft - 1 &&
          metrics.paperRight <= metrics.scrollerRight + 1,
        renderedWidth: metrics.outerWidth > 400,
      };
    }).toEqual({ fitsWidth: true, renderedWidth: true });
  }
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
  await expect(
    page.getByText(
      "Upload an existing PDF, DOCX, or JSON Resume file. We'll pull out what we can find, and you choose what to bring in before anything changes."
    )
  ).toBeVisible();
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

test("Experience title and section checkboxes control the resume preview", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Try demo resume" }).click();
  await expect(page.getByRole("button", { name: "Try demo resume" })).toBeEnabled();

  const preview = page.locator("article");
  await expect(preview.getByText("The Sparks Foundation")).toBeVisible();
  await expect(preview.locator("h2", { hasText: "Experience" })).toBeVisible();
  await expect(preview.locator("h2", { hasText: "Projects" })).toBeVisible();
  await expect(preview.locator("h2", { hasText: "Skills" })).toBeVisible();

  await page.locator("#accordion-trigger-experience").click();
  const titleInput = page.getByLabel("Section Title", { exact: true });
  await expect(titleInput).toBeVisible();
  await titleInput.fill("Work History");
  await expect(preview.locator("h2", { hasText: "Work History" })).toBeVisible();
  await expect(page.locator("#accordion-trigger-experience")).toContainText("Work History");

  const experienceToggle = page.getByRole("checkbox", {
    name: "Include an experience section on my resume",
  });
  await experienceToggle.uncheck();
  await expect(preview.locator("h2", { hasText: "Work History" })).toHaveCount(0);

  await page.locator("#accordion-trigger-projects").click();
  const projectsToggle = page.getByRole("checkbox", {
    name: "Include a projects section on my resume",
  });
  await projectsToggle.uncheck();
  await expect(preview.locator("h2", { hasText: "Projects" })).toHaveCount(0);

  await page.locator("#accordion-trigger-skills").click();
  const skillsToggle = page.getByRole("checkbox", {
    name: "Include a skills section on my resume",
  });
  await skillsToggle.uncheck();
  await expect(preview.locator("h2", { hasText: "Skills" })).toHaveCount(0);

  await page.reload();
  await waitForBuilder(page);
  await expect(page.locator("article h2", { hasText: "Work History" })).toHaveCount(0);
  await expect(page.locator("article h2", { hasText: "Projects" })).toHaveCount(0);
  await expect(page.locator("article h2", { hasText: "Skills" })).toHaveCount(0);

  await expect(page.locator("#accordion-trigger-experience")).toContainText("Work History");
  await page.locator("#accordion-trigger-experience").click();
  const persistedToggle = page.getByRole("checkbox", {
    name: "Include an experience section on my resume",
  });
  await expect(persistedToggle).not.toBeChecked();
  await persistedToggle.check();
  await expect(page.locator("article h2", { hasText: "Work History" })).toBeVisible();
});

test("editable titles for the six selected sections update the preview and persist", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Try demo resume" }).click();
  await expect(page.getByRole("button", { name: "Try demo resume" })).toBeEnabled();

  const preview = page.locator("article");
  const titleCases = [
    { id: "projects", title: "Selected Projects" },
    { id: "skills", title: "Technical Skills" },
    { id: "certifications", title: "Certifications & Courses" },
    { id: "achievements", title: "Key Achievements" },
    { id: "languages", title: "Spoken Languages" },
    { id: "declaration", title: "Candidate Declaration" },
  ];

  for (const { id, title } of titleCases) {
    const trigger = page.locator(`#accordion-trigger-${id}`);
    await trigger.click();
    const panel = page.locator(`#accordion-panel-${id}`);
    const titleInput = panel.getByLabel("Section Title", { exact: true });
    await expect(titleInput).toBeVisible();
    await titleInput.fill(title);
    await expect(preview.locator("h2", { hasText: title })).toBeVisible();
    await expect(trigger).toContainText(title);
  }

  await page.locator("#accordion-trigger-education").click();
  await expect(page.locator("#accordion-panel-education")).toBeVisible();
  await expect(
    page.locator("#accordion-panel-education").getByLabel("Section Title", { exact: true })
  ).toHaveCount(0);

  await page.reload();
  await waitForBuilder(page);
  for (const { id, title } of titleCases) {
    await expect(page.locator(`#accordion-trigger-${id}`)).toContainText(title);
    await expect(preview.locator("h2", { hasText: title })).toBeVisible();
  }
});

test("light theme uses the warm stone background for the page and dialogs", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  const stone = "rgb(227, 220, 207)";
  await expect(page.locator("body")).toHaveCSS("background-color", stone);

  await page.getByRole("button", { name: "Download resume" }).click();
  const downloadDialog = page.getByRole("dialog", { name: "Download Resume" });
  await expect(downloadDialog).toBeVisible();
  await expect(downloadDialog).toHaveCSS("background-color", stone);
  await expect(downloadDialog.getByRole("heading", { name: "Download Resume" })).toHaveCSS(
    "color",
    "rgb(0, 0, 0)"
  );
  await expect(
    downloadDialog.getByText("Choose a filename and format for your resume.")
  ).toHaveCSS("color", "rgb(24, 24, 27)");
  await page.keyboard.press("Escape");
  await expect(downloadDialog).toBeHidden();

  await page.getByRole("button", { name: "Import resume" }).click();
  const importDialog = page.getByRole("dialog", { name: "Import Resume" });
  await expect(importDialog).toBeVisible();
  await expect(importDialog).toHaveCSS("background-color", stone);
  await page.keyboard.press("Escape");
  await expect(importDialog).toBeHidden();

  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  const atsDialog = page.getByRole("dialog", { name: "ATS Insights" });
  await expect(atsDialog).toBeVisible();
  await expect(atsDialog).toHaveCSS("background-color", stone);
  await page.keyboard.press("Escape");
  await expect(atsDialog).toBeHidden();

  await page.getByRole("button", { name: "Open application tracker" }).click();
  const trackerDialog = page.getByRole("dialog", { name: "Application Tracker" });
  await expect(trackerDialog).toBeVisible();
  await expect(trackerDialog).toHaveCSS("background-color", stone);
  await page.keyboard.press("Escape");
  await expect(trackerDialog).toBeHidden();

  await page.getByRole("button", { name: /Search tools/ }).click();
  const commandPalette = page.getByRole("dialog", { name: "Command palette" });
  await expect(commandPalette).toBeVisible();
  await expect(commandPalette).toHaveCSS("background-color", stone);
  const commandInput = commandPalette.getByPlaceholder("Type a command...");
  await expect(commandInput).toHaveCSS("color", "rgb(0, 0, 0)");
  const placeholderColor = await commandInput.evaluate(
    (element) => getComputedStyle(element, "::placeholder").color
  );
  expect(placeholderColor).toBe("rgba(0, 0, 0, 0.74)");
  await page.keyboard.press("Escape");
  await expect(commandPalette).toBeHidden();

  await page.getByRole("button", { name: "Team Udbhav" }).click();
  const teamDialog = page.getByRole("dialog", { name: "Team Udbhav" });
  await expect(teamDialog).toBeVisible();
  await expect(teamDialog).toHaveCSS("background-color", stone);
  await teamDialog.getByRole("button", { name: /Special Thanks/ }).click();
  const thanksDialog = page.getByRole("dialog", { name: "Special Thanks" });
  await expect(thanksDialog).toBeVisible();
  await expect(thanksDialog).toHaveCSS("background-color", stone);
});

test("footer keeps the dotted backdrop and all 15 special-thanks links", async ({ page }) => {
  await waitForBuilder(page);

  await expect(
    page.getByText("Built with Purpose. Preserved for Excellence.")
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Team Udbhav" })).toBeVisible();
  await expect(page.locator(".footer-dots")).toHaveCSS(
    "background-image",
    /radial-gradient/
  );

  await page.getByRole("button", { name: "Team Udbhav" }).click();
  const teamDialog = page.getByRole("dialog", { name: "Team Udbhav" });
  await expect(teamDialog).toBeVisible();
  await teamDialog.getByRole("button", { name: "Special Thanks, 15 contributors" }).click();

  const thanksDialog = page.getByRole("dialog", { name: "Special Thanks" });
  await expect(thanksDialog).toBeVisible();
  const contributors = thanksDialog.getByRole("list", {
    name: "Special thanks contributors",
  });
  await expect(contributors.getByRole("link")).toHaveCount(15);

  const raghunandan = thanksDialog.getByRole("link", {
    name: "Raghunandan GA on LinkedIn",
  });
  await expect(raghunandan).toBeVisible();
  await expect(raghunandan).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/raghunandan-g-a-a75a52376/"
  );
});

test("workspace panels stay equal height and capped on tall screens", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await waitForBuilder(page);
  await page.waitForTimeout(1200);

  const grid = page.getByTestId("workspace-panels");
  await expect(grid).toBeVisible();
  const gridBox = await grid.boundingBox();
  expect(gridBox).not.toBeNull();
  expect(gridBox?.height ?? 0).toBeGreaterThanOrEqual(1199);
  expect(gridBox?.height ?? 0).toBeLessThanOrEqual(1201);

  const panels = grid.locator(".glass-panel");
  await expect(panels).toHaveCount(2);
  const builderBox = await panels.nth(0).boundingBox();
  const previewBox = await panels.nth(1).boundingBox();
  expect(builderBox).not.toBeNull();
  expect(previewBox).not.toBeNull();
  expect(builderBox?.height ?? 0).toBeGreaterThanOrEqual(1199);
  expect(Math.abs((builderBox?.height ?? 0) - (previewBox?.height ?? 0))).toBeLessThan(1);
});

test("builder header actions stay right-aligned beside the title on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForBuilder(page);

  const actionNames = [
    "Open ATS Insights",
    "Open application tracker",
    "Import resume",
  ];
  const labelColor = async (buttonName: string, label: string) => {
    const text = page
      .getByRole("button", { name: buttonName, exact: true })
      .getByText(label, { exact: true });
    await expect(text).toBeVisible();
    return text.evaluate((element) => getComputedStyle(element).color);
  };

  const atsColor = await labelColor("Open ATS Insights", "ATS Insights");
  expect(await labelColor("Open application tracker", "Applications")).toBe(atsColor);
  expect(await labelColor("Import resume", "Import Resume")).toBe(atsColor);

  for (const width of [1440, 1366, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);

    const title = page.getByRole("heading", { name: "Resume Builder" });
    await expect(
      page
        .getByRole("button", { name: "Open application tracker", exact: true })
        .getByText("Applications", { exact: true })
    ).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: "Import resume", exact: true })
        .getByText("Import Resume", { exact: true })
    ).toBeVisible();

    const rowBox = await title.locator("..").boundingBox();
    const titleBox = await title.boundingBox();
    expect(rowBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    if (!rowBox || !titleBox) return;

    const titleCenter = titleBox.y + titleBox.height / 2;
    for (const name of actionNames) {
      const button = page.getByRole("button", { name, exact: true });
      await expect(button).toBeVisible();
      const box = await button.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;

      expect(box.x).toBeGreaterThanOrEqual(rowBox.x);
      expect(box.x + box.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 2);
      expect(Math.abs(box.y + box.height / 2 - titleCenter)).toBeLessThanOrEqual(4);
    }

    const importBox = await page
      .getByRole("button", { name: "Import resume", exact: true })
      .boundingBox();
    expect(importBox).not.toBeNull();
    if (!importBox) return;
    expect(
      Math.abs(importBox.x + importBox.width - (rowBox.x + rowBox.width))
    ).toBeLessThanOrEqual(2);
  }
});

test("saved ATS target restores and a tailored copy keeps it", async ({ page }) => {
  await waitForBuilder(page);

  const openAts = async () => {
    await page.getByRole("button", { name: "Open ATS Insights" }).click();
    const dialog = page.getByRole("dialog", { name: "ATS Insights" });
    await expect(dialog).toBeVisible();
    return dialog;
  };

  let dialog = await openAts();
  await dialog.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await dialog.getByRole("button", { name: "Analyze match", exact: true }).click();
  await expect(dialog.getByText("Target saved", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.reload();
  await waitForBuilder(page);
  dialog = await openAts();
  await expect(dialog.getByText("Target saved", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Edit job description" }).click();
  await expect(dialog.getByLabel("Job description", { exact: true })).toHaveValue(
    SAMPLE_JOB_DESCRIPTION
  );

  await dialog.getByRole("button", { name: "Create tailored copy" }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Resume list: My Resume —/ })
  ).toBeVisible();

  await openResumeMenu(page);
  await expect(page.getByRole("menuitemradio")).toHaveCount(2);
  await expect(
    page.getByRole("menuitemradio", { name: "My Resume", exact: true })
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await page.reload();
  await waitForBuilder(page);
  dialog = await openAts();
  await expect(dialog.getByText("Target saved", { exact: true })).toBeVisible();
});

test("tailored copy diff persists and compares edits with the original", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Try demo resume" }).click();
  await expect(page.getByRole("button", { name: "Try demo resume" })).toBeEnabled();

  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  const ats = page.getByRole("dialog", { name: "ATS Insights" });
  await ats.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await ats.getByRole("button", { name: "Analyze match", exact: true }).click();
  await expect(ats.getByText("Target saved", { exact: true })).toBeVisible();
  await ats.getByRole("button", { name: "Create tailored copy" }).click();
  await expect(ats).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Resume list: My Resume —/ })
  ).toBeVisible();

  await page.reload();
  await waitForBuilder(page);
  const diffButton = page.getByRole("button", { name: "View tailored copy changes" });
  await expect(diffButton).toBeVisible();
  await diffButton.click();
  const diffDialog = page.getByRole("dialog", { name: "Tailored Copy Changes" });
  await expect(diffDialog).toBeVisible();
  await expect(diffDialog.getByText("No content changes yet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(diffDialog).toBeHidden();

  const summaryTrigger = page.locator("#accordion-trigger-summary");
  if ((await summaryTrigger.getAttribute("aria-expanded")) !== "true") {
    await summaryTrigger.click();
  }
  const summary = page.getByLabel("Summary Text");
  await expect(summary).toBeVisible();
  const original = await summary.inputValue();
  expect(original.length).toBeGreaterThan(0);
  const added = "Focused on reliable web platforms.";
  await summary.fill(`${original} ${added}`);

  await diffButton.click();
  await expect(diffDialog).toBeVisible();
  await expect(diffDialog.getByText("1 change from the original resume.")).toBeVisible();
  await expect(diffDialog.getByRole("heading", { name: "Professional summary" })).toBeVisible();
  await expect(diffDialog.getByText(added)).toBeVisible();
  await expect(diffDialog).toContainText(original);
});

test("ATS New target clears the current job description and saved target", async ({ page }) => {
  await waitForBuilder(page);
  const dialog = page.getByRole("dialog", { name: "ATS Insights" });
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();

  const textarea = dialog.getByLabel("Job description", { exact: true });
  await textarea.fill(SAMPLE_JOB_DESCRIPTION);
  await dialog.getByRole("button", { name: "Analyze match", exact: true }).click();
  await expect(dialog.getByText("Target saved", { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = JSON.parse(
          localStorage.getItem("resumint:resume-store") ?? "{}"
        );
        const checkpoints = JSON.parse(
          localStorage.getItem("resumint:ats-checkpoints:v1") ?? "{}"
        );
        return Boolean(checkpoints[store.activeId]);
      })
    )
    .toBe(true);

  await dialog.getByRole("button", { name: "New target" }).click();
  await expect(textarea).toHaveValue("");
  await expect(textarea).toBeFocused();
  await expect(dialog.getByText("Target saved", { exact: true })).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = JSON.parse(
          localStorage.getItem("resumint:resume-store") ?? "{}"
        );
        const checkpoints = JSON.parse(
          localStorage.getItem("resumint:ats-checkpoints:v1") ?? "{}"
        );
        return Boolean(checkpoints[store.activeId]);
      })
    )
    .toBe(false);
  await expect(
    dialog.getByRole("button", { name: "Analyze match", exact: true })
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await page.reload();
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Job description", { exact: true })).toHaveValue("");
  await expect(dialog.getByText("Target saved", { exact: true })).toHaveCount(0);
});

test("ATS layout quick fix applies Classic immediately", async ({ page }) => {
  await waitForBuilder(page);

  const modern = page.getByRole("radio", { name: "Modern", exact: true });
  await modern.click();
  await expect(modern).toHaveAttribute("aria-checked", "true");

  const dialog = page.getByRole("dialog", { name: "ATS Insights" });
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await dialog.getByRole("button", { name: "Analyze match", exact: true }).click();
  await dialog.getByRole("tab", { name: "ATS Checks" }).click();

  const switchClassic = dialog.getByRole("button", { name: "Switch to Classic" });
  await expect(switchClassic).toBeVisible();
  await switchClassic.click();
  await expect(
    page.getByRole("radio", { name: "Classic", exact: true })
  ).toHaveAttribute("aria-checked", "true");
  await expect(switchClassic).toHaveCount(0);
});

test("safe ATS fixes preview exact changes and apply together", async ({ page }) => {
  await waitForBuilder(page);
  const modern = page.getByRole("radio", { name: "Modern", exact: true });
  await modern.click();
  await expect(modern).toHaveAttribute("aria-checked", "true");

  const beforeSkills = await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("resumint:resume-store") ?? "{}");
    const active = store.resumes?.find(
      (resume: { id: string }) => resume.id === store.activeId
    );
    return active?.data?.skills?.length ?? 0;
  });

  const dialog = page.getByRole("dialog", { name: "ATS Insights" });
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await dialog.getByRole("button", { name: "Analyze match", exact: true }).click();

  const reviewButton = dialog.getByRole("button", { name: /Review safe fixes \(\d+\)/ });
  await expect(reviewButton).toBeVisible();
  const reviewLabel = await reviewButton.innerText();
  const totalSafeFixes = Number(reviewLabel.match(/\((\d+)\)/)?.[1] ?? 0);
  expect(totalSafeFixes).toBeGreaterThanOrEqual(2);
  await reviewButton.click();

  const preview = dialog.getByRole("region", { name: "Safe ATS fixes preview" });
  await expect(preview).toBeVisible();
  await expect(preview.getByText(/Nothing is applied until you confirm/)).toBeVisible();

  const skillChecks = preview.getByRole("checkbox", { name: /^Add .+ to Skills/ });
  const layoutCheck = preview.getByRole("checkbox", {
    name: /Switch layout from Modern to Classic/,
  });
  expect(await skillChecks.count()).toBe(totalSafeFixes - 1);
  await expect(layoutCheck).toBeChecked();
  for (const checkbox of await skillChecks.all()) {
    await expect(checkbox).toBeChecked();
  }

  const changeSummary = preview.locator('[aria-live="polite"]');
  await expect(changeSummary).toContainText("What will change");
  await expect(changeSummary).toContainText("Skills: add");
  await expect(changeSummary).toContainText("Layout: Modern → Classic");

  await layoutCheck.uncheck();
  await expect(changeSummary).not.toContainText("Layout: Modern → Classic");
  for (const checkbox of await skillChecks.all()) {
    await checkbox.uncheck();
  }
  await expect(changeSummary).toContainText("Nothing selected.");
  await expect(
    preview.getByRole("button", { name: "Apply 0 safe fixes" })
  ).toBeDisabled();

  for (const checkbox of await skillChecks.all()) {
    await checkbox.check();
  }
  await layoutCheck.check();
  await preview
    .getByRole("button", { name: `Apply ${totalSafeFixes} safe fixes` })
    .click();

  await expect(
    page.getByText(/Added \d+ must-have skills? and switched to the Classic layout\./)
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "Classic", exact: true })
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    dialog.getByRole("region", { name: "Review added skills" })
  ).toBeVisible();
  await expect(
    dialog.getByRole("region", { name: "Safe ATS fixes preview" })
  ).toHaveCount(0);

  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = JSON.parse(localStorage.getItem("resumint:resume-store") ?? "{}");
        const active = store.resumes?.find(
          (resume: { id: string }) => resume.id === store.activeId
        );
        return active?.data?.skills?.length ?? 0;
      })
    )
    .toBeGreaterThan(beforeSkills);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = JSON.parse(localStorage.getItem("resumint:resume-store") ?? "{}");
        const active = store.resumes?.find(
          (resume: { id: string }) => resume.id === store.activeId
        );
        return active?.data?.template;
      })
    )
    .toBe("classic");
});

test("ATS checks and keyword rows expose quick fixes and remember the open section", async ({ page }) => {
  await waitForBuilder(page);

  const dialog = page.getByRole("dialog", { name: "ATS Insights" });
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await dialog.getByRole("button", { name: "Analyze match", exact: true }).click();

  await dialog.getByRole("tab", { name: "ATS Checks" }).click();
  const fixSkills = dialog.getByRole("button", { name: "Fix in Skills" });
  await expect(fixSkills).toBeVisible();
  await fixSkills.click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText("Opened Skills. Reopen ATS Insights to see the updated result.")
  ).toBeVisible();
  await expect(page.locator("#accordion-trigger-skills")).toHaveAttribute(
    "aria-expanded",
    "true"
  );

  await page.reload();
  await waitForBuilder(page);
  await expect(page.locator("#accordion-trigger-skills")).toHaveAttribute(
    "aria-expanded",
    "true"
  );

  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: "Keywords" }).click();
  await dialog.getByLabel("Search job keywords").fill("React");
  await dialog.getByRole("button", { name: "Show details for React" }).click();
  await dialog.getByRole("button", { name: "Add to Skills" }).click();
  await dialog.getByRole("button", { name: "Add skill", exact: true }).click();
  await expect(page.getByText("React added to Skills.")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = JSON.parse(
          localStorage.getItem("resumint:resume-store") ?? "{}"
        );
        const active = store.resumes?.find(
          (resume: { id: string }) => resume.id === store.activeId
        );
        return active?.data?.skills?.some(
          (skill: { label: string }) => skill.label === "React"
        );
      })
    )
    .toBe(true);
});

test("a second tab warns before overwriting resume changes", async ({ page, context }) => {
  const otherTab = await context.newPage();
  await waitForBuilder(page);
  await waitForBuilder(otherTab);

  await page.getByLabel("Full Name").fill("From Tab One");
  const conflict = otherTab.getByRole("alert").filter({ hasText: "Another tab saved" });
  await expect(conflict).toBeVisible();
  await conflict.getByRole("button", { name: "Load other tab" }).click();

  await expect(otherTab.getByLabel("Full Name")).toHaveValue("From Tab One");

  await otherTab.getByLabel("Full Name").fill("From Tab Two");
  const secondConflict = page.getByRole("alert").filter({ hasText: "Another tab saved" });
  await expect(secondConflict).toBeVisible();
  await secondConflict.getByRole("button", { name: "Keep this tab" }).click();
  await expect(page.getByLabel("Full Name")).toHaveValue("From Tab One");
  await page.reload();
  await expect(page.getByLabel("Full Name")).toHaveValue("From Tab One");
  await otherTab.close();
});

test("application tracker saves, updates, exports, and restores records", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Open application tracker" }).click();
  const tracker = page.getByRole("dialog", { name: "Application Tracker" });
  await expect(tracker).toBeVisible();

  await tracker.getByRole("button", { name: "Add application" }).first().click();
  await expect(
    tracker.getByText("A resume snapshot will be saved with this application.")
  ).toBeVisible();
  await tracker.getByLabel("Company").fill("Acme");
  await tracker.getByLabel("Role").fill("Frontend Engineer");
  await tracker.getByLabel("Stage").selectOption({ label: "Applied — Application submitted" });
  await tracker.getByLabel("Applied date").fill("2026-01-02");
  await tracker.getByLabel("Source").fill("Referral");
  await tracker.getByLabel("Notes").fill("Referred by Sam");
  await tracker.getByRole("button", { name: "Add application" }).click();

  await expect(tracker.getByText("Acme")).toBeVisible();
  await expect(tracker.getByText("Frontend Engineer")).toBeVisible();
  await expect(tracker.getByText("Referral")).toBeVisible();

  await tracker.getByRole("button", { name: "Edit Acme Frontend Engineer" }).click();
  await tracker.getByLabel("Role").fill("Senior Frontend Engineer");
  await tracker.getByRole("button", { name: "Save changes" }).click();
  await expect(tracker.getByText("Senior Frontend Engineer")).toBeVisible();

  await tracker.getByLabel("Stage").selectOption("interviewing");
  await expect(tracker.getByLabel("Stage")).toHaveValue("interviewing");

  const downloadPromise = page.waitForEvent("download");
  await tracker.getByRole("button", { name: "CSV", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/ResuMint_Applications_.*\.csv/);

  await tracker.getByRole("button", { name: "Close application tracker" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Resume Builder" })).toBeVisible();
  await page.getByRole("button", { name: "Open application tracker" }).click();
  await expect(page.getByText("Senior Frontend Engineer")).toBeVisible();
  await expect(page.getByText("Referred by Sam")).toBeVisible();

  const savedSnapshotButton = tracker.getByRole("button", {
    name: "View saved resume snapshot for Acme Senior Frontend Engineer",
  });
  await expect(savedSnapshotButton).toBeVisible();
  await savedSnapshotButton.click();
  const savedSnapshotDialog = page.getByRole("dialog", { name: "Saved Resume Snapshot" });
  await expect(savedSnapshotDialog).toBeVisible();
  await expect(
    savedSnapshotDialog.getByText("No ATS match score was saved with this snapshot.")
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(savedSnapshotDialog).toBeHidden();
});

test("application tracker imports CSV and JSON files and skips duplicates", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Open application tracker" }).click();
  const tracker = page.getByRole("dialog", { name: "Application Tracker" });
  const fileInput = tracker.getByLabel("Import applications file");
  const csv = [
    "Company,Role,Stage,Applied date,Source,Resume,Next action,Next action date,Notes,Job description",
    '"Beta, Corp","Data Analyst","Interviewing","2026-01-03","Referral","My Resume","Follow up","2000-01-01","Met at fair","Analyze data"',
    "Gamma,QA Engineer,Applied,2026-01-04,LinkedIn,,,,,",
  ].join("\r\n");

  await fileInput.setInputFiles({
    name: "applications.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(page.getByText("Imported 2 applications.", { exact: true })).toBeVisible();
  await expect(tracker.getByRole("article")).toHaveCount(2);
  await expect(tracker.getByText("Beta, Corp")).toBeVisible();
  await expect(tracker.getByText("1 due", { exact: true })).toBeVisible();

  await fileInput.setInputFiles({
    name: "applications.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(
    page.getByText("Those applications are already in your tracker.", { exact: true })
  ).toBeVisible();
  await expect(tracker.getByRole("article")).toHaveCount(2);

  await fileInput.setInputFiles({
    name: "applications.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        applications: [
          {
            company: "Delta",
            role: "Product Designer",
            stage: "saved",
            notes: "From JSON",
          },
        ],
      })
    ),
  });
  await expect(page.getByText("Imported 1 application.", { exact: true })).toBeVisible();
  await expect(tracker.getByRole("article")).toHaveCount(3);
  await expect(tracker.getByText("Delta")).toBeVisible();
});

test("ATS target opens a prefilled application form", async ({ page }) => {
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Open ATS Insights" }).click();
  const ats = page.getByRole("dialog", { name: "ATS Insights" });
  await ats.getByLabel("Job description", { exact: true }).fill(SAMPLE_JOB_DESCRIPTION);
  await ats.getByRole("button", { name: "Analyze match", exact: true }).click();
  await ats.getByRole("button", { name: "Track application" }).click();

  await expect(ats).toBeHidden();
  const tracker = page.getByRole("dialog", { name: "Application Tracker" });
  await expect(tracker).toBeVisible();
  await expect(tracker.getByRole("heading", { name: "New application" })).toBeVisible();
  await expect(tracker.getByLabel("Company")).toHaveValue("");
  await expect(tracker.getByLabel("Role")).toHaveValue("Software Engineer");
  await expect(tracker.getByLabel("Job description")).toHaveValue(SAMPLE_JOB_DESCRIPTION);
  expect(await tracker.getByLabel("Linked resume").inputValue()).not.toBe("");
  await expect(tracker.getByText(/Snapshot saved/)).toBeVisible();

  await tracker.getByLabel("Company").fill("Acme");
  await tracker.getByRole("button", { name: "Add application" }).click();
  await expect(tracker.getByText("Acme")).toBeVisible();
  await expect(tracker.getByText("Software Engineer")).toBeVisible();
  await expect(tracker.getByText("My Resume")).toBeVisible();

  const snapshotButton = tracker.getByRole("button", {
    name: "View saved resume snapshot for Acme Software Engineer",
  });
  await expect(snapshotButton).toContainText("% match");
  await snapshotButton.click();
  const snapshotDialog = page.getByRole("dialog", { name: "Saved Resume Snapshot" });
  await expect(snapshotDialog).toBeVisible();
  await expect(snapshotDialog.getByRole("heading", { name: "Saved resume snapshot" })).toBeVisible();
  await expect(snapshotDialog.getByText("Acme · Software Engineer", { exact: true })).toBeVisible();
  await expect(snapshotDialog.getByText("Job match", { exact: true })).toBeVisible();
  await expect(snapshotDialog.getByText("Critical", { exact: true })).toBeVisible();
  await expect(snapshotDialog.getByText("No ATS match score was saved with this snapshot.")).toHaveCount(0);
  await snapshotDialog.getByText("Saved job description").click();
  await expect(snapshotDialog.locator("details pre")).toContainText("Playwright");

  await page.keyboard.press("Escape");
  await expect(snapshotDialog).toBeHidden();
  await expect(tracker).toBeVisible();
});
