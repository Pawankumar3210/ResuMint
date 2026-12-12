import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const { joinTextItems, parseResumeText } = await load("utils/resumeParser.ts");

function run(str, x, width) {
  return { str, x, y: 100, width, height: 11 };
}

test("PDF text runs that touch are joined without inventing spaces", () => {
  assert.equal(
    joinTextItems([run("E", 36, 8.6), run("DUCATION", 44.6, 54.3)]),
    "EDUCATION"
  );
  assert.equal(
    joinTextItems([run("I", 41.5, 3.7), run("nfosys Springboard", 45.1, 86)]),
    "Infosys Springboard"
  );
  assert.equal(
    joinTextItems([run("Optimization", 82.8, 62.4), run(", exploring", 145.2, 90)]),
    "Optimization, exploring"
  );
});

test("PDF punctuation and normal word gaps stay readable", () => {
  assert.equal(
    joinTextItems([run("Pandas", 121.1, 34.3), run(",", 155.3, 2.8), run("NumPy", 160.8, 35.5)]),
    "Pandas, NumPy"
  );
  assert.equal(
    joinTextItems([run("Hello", 0, 20), run("World", 30, 20)]),
    "Hello World"
  );
  assert.equal(
    joinTextItems([run("Hello ", 0, 24), run("World", 26, 20)]),
    "Hello World"
  );
  assert.equal(
    joinTextItems([run("Hello", 0, 20), run(" World", 21, 20)]),
    "Hello World"
  );
});

test("split, letter-spaced, and compound headings keep every resume section", () => {
  const parsed = parseResumeText(`Example Person
+91 98765 43210 | test@example.com | https://www.linkedin.com/in/test

E DUCATION
Example Institute of Technology Hassan, Karnataka
Bachelor of Computer Applications - General: CGPA: 9.07 Aug 2023 - July 2026

E XPERIENCE
AI/ML Intern - Internship 7.0 June 2025 - August 2025
Example Software Labs Virtual
• Completed an assignment understanding emerging AI
technologies and their real-world applications.
• Evaluated the model using accuracy and F1-score.
Data Analyst Intern August 2024
Example Solutions LLP Mysore, Karnataka
• Developed a loan eligibility prediction model using Python.

P R O J E C T S
Sample Project | Python, OpenCV Feb 2026 - Apr 2026
• Built a real-time computer vision project.
• Integrated FastAPI and WebSockets.
Second Project | Java, MySQL Jan 2026 - Feb 2026
• Built a database-backed dashboard.

T ECHNICAL SKILLS
Programming Languages: Python, Java
Databases: MySQL

A CHIEVEMENTS / CERTIFICATES
• Secured top rank in college.
• Google Analytics Certified in web analysis.
`);

  assert.equal(parsed.summary.detectedName, true);
  assert.equal(parsed.summary.educationCount, 1);
  assert.equal(parsed.summary.experienceCount, 2);
  assert.equal(parsed.summary.projectCount, 2);
  assert.equal(parsed.summary.skillCount, 3);
  assert.equal(parsed.summary.certificationCount, 1);
  assert.equal(parsed.summary.achievementCount, 1);
  assert.deepEqual(parsed.sectionOrder, [
    "education",
    "experience",
    "projects",
    "skills",
    "achievements",
    "certifications",
  ]);

  assert.equal(parsed.data.education?.[0]?.institution, "Example Institute of Technology");
  assert.equal(parsed.data.education?.[0]?.location, "Hassan, Karnataka");
  assert.equal(parsed.data.experience?.[0]?.role, "AI/ML Intern");
  assert.equal(parsed.data.experience?.[0]?.organization, "Example Software Labs");
  assert.equal(parsed.data.experience?.[0]?.location, "Virtual");
  assert.match(
    parsed.data.experience?.[0]?.description ?? "",
    /technologies and their real-world applications/
  );
  assert.equal(parsed.data.experience?.[1]?.organization, "Example Solutions LLP");
  assert.equal(parsed.data.experience?.[1]?.location, "Mysore, Karnataka");
  assert.equal(parsed.data.projects?.[0]?.name, "Sample Project");
  assert.equal(parsed.data.projects?.[0]?.techStack, "Python, OpenCV");
  assert.equal(parsed.data.projects?.[1]?.name, "Second Project");
  assert.equal(parsed.data.projects?.[1]?.techStack, "Java, MySQL");
  assert.equal(
    parsed.data.achievements?.[0]?.text,
    "Secured top rank in college."
  );
  assert.equal(
    parsed.data.certifications?.[0]?.name,
    "Google Analytics Certified in web analysis."
  );
  assert.equal(
    parsed.data.skills?.some((skill) =>
      /ACHIEVEMENTS|technologies and their real-world|Example Software/.test(skill.label)
    ),
    false
  );
});

test("real-world resume recovers header summary, locations, projects, volunteering, and certifications", () => {
  const parsed = parseResumeText(`Example Person
+91 98765 43210 — person@example.com — linkedin.com/in/example — github.com/example
Computer Science student focused on Machine Learning and AI, with experience building ML pipelines and solving real-world classification problems. Strong in DSA and analytical problem-solving, with a drive to turn theory into impactful solutions.

Education
Example Institute of Technology New Delhi, IN
Bachelor of Technology in Computer Science & Engineering; CGPA: 9.22/10.0 Graduating in 2028

Experience
Summer Intern - Machine Learning June 2026 - Present
Example Airports Authority Safdarjung Airport, New Delhi
• Investigated deep learning methodologies for accident report classification.
• Analyzed data preparation techniques for text-heavy datasets.

Projects
Sample Project | FastAPI, Node.js, Gemini Live API GitHub https://github.com/example/sample
• Built a real-time AI coaching platform.
Second Project | Python, TensorFlow GitHub https://github.com/example/second
• Built an image classification system.

Activities & Leadership
Mentor Program Mentee Feb 2026 - June 2026
Selected amongst top 100 from 21,000+ applicants Remote
• Engaged in technical mentorship with a senior engineer.

Codess.cafe Mentee | Part of a dedicated community for Women in STEM & their ML cohort Oct 2024 - Present

Volunteering
Volunteer at Example Charity | Packed and distributed essentials. Oct 2024 - Present

Certifications
DeepLearning.AI: Advanced Learning Algorithms (2026) - Supervised Learning: Regression & Classification (2026) - Mathematics for Machine Learning (2025)
`);

  assert.equal(parsed.summary.detectedName, true);
  assert.equal(parsed.summary.educationCount, 1);
  assert.equal(parsed.summary.experienceCount, 1);
  assert.equal(parsed.summary.projectCount, 2);
  assert.equal(parsed.summary.certificationCount, 3);
  assert.match(parsed.data.summary?.text ?? "", /Computer Science student focused/);

  assert.equal(
    parsed.data.education?.[0]?.institution,
    "Example Institute of Technology"
  );
  assert.equal(parsed.data.education?.[0]?.location, "New Delhi, IN");
  assert.equal(
    parsed.data.education?.[0]?.degree,
    "Bachelor of Technology in Computer Science & Engineering"
  );

  assert.equal(parsed.data.experience?.length, 1);
  assert.equal(parsed.data.experience?.[0]?.role, "Summer Intern - Machine Learning");
  assert.equal(parsed.data.experience?.[0]?.organization, "Example Airports Authority");
  assert.equal(parsed.data.experience?.[0]?.location, "Safdarjung Airport, New Delhi");

  assert.equal(parsed.data.custom?.title, "Volunteering");
  assert.equal(parsed.data.custom?.layout, "entries");
  assert.equal(parsed.data.custom?.entries?.length, 3);
  assert.deepEqual(
    parsed.data.custom?.entries?.map((entry) => [
      entry.title,
      entry.organization,
      entry.type,
      entry.location,
    ]),
    [
      ["Mentor Program Mentee", "", "Club Experience", "Remote"],
      ["Codess.cafe Mentee", "", "Club Experience", ""],
      ["Volunteer", "Example Charity", "", ""],
    ]
  );
  assert.equal(parsed.data.custom?.entries?.[0]?.startMonth, "Feb");
  assert.equal(parsed.data.custom?.entries?.[0]?.startYear, "2026");
  assert.equal(parsed.data.custom?.entries?.[0]?.endMonth, "Jun");
  assert.equal(parsed.data.custom?.entries?.[0]?.bullets, true);
  assert.match(
    parsed.data.custom?.entries?.[0]?.description ?? "",
    /Selected amongst top 100 from 21,000\+ applicants/
  );
  assert.equal(parsed.data.custom?.entries?.[1]?.current, true);
  assert.match(
    parsed.data.custom?.entries?.[1]?.description ?? "",
    /Women in STEM/
  );
  assert.match(
    parsed.data.custom?.body ?? "",
    /Mentor Program Mentee\nClub Experience\nRemote\nFeb 2026 — Jun 2026/
  );
  assert.match(parsed.data.custom?.body ?? "", /Codess\.cafe Mentee\nClub Experience\nOct 2024 — Present/);
  assert.match(parsed.data.custom?.body ?? "", /Volunteer — Example Charity\nOct 2024 — Present/);
  assert.doesNotMatch(parsed.data.custom?.body ?? "", /applicants Remote/);
  assert.doesNotMatch(parsed.data.custom?.body ?? "", /Volunteer — Example Charity\nClub Experience/);

  assert.equal(parsed.data.projects?.[0]?.name, "Sample Project");
  assert.equal(parsed.data.projects?.[0]?.githubUrl, "github.com/example/sample");
  assert.equal(parsed.data.projects?.[0]?.liveUrl, "");
  assert.equal(parsed.data.projects?.[1]?.name, "Second Project");
  assert.equal(parsed.data.projects?.[1]?.githubUrl, "github.com/example/second");
  assert.equal(parsed.data.projects?.[1]?.liveUrl, "");

  assert.deepEqual(
    parsed.data.certifications?.map((entry) => entry.name),
    [
      "DeepLearning.AI: Advanced Learning Algorithms",
      "Supervised Learning: Regression & Classification",
      "Mathematics for Machine Learning",
    ]
  );
  assert.deepEqual(
    parsed.data.certifications?.map((entry) => entry.year),
    ["2026", "2026", "2025"]
  );
  assert.ok(parsed.sectionOrder.includes("custom"));
});

test("wrapped PDF continuation lines stay inside their original bullet", () => {
  const base = `Example Person
person@example.com

Experience
AI/ML Intern Apr 2026 - Present
Example Co Remote
• Built an end-to-end firewall layer for adversarial prompt

detection, while contributing to a FastAPI inference backend.
• Built a second independent system.`;

  for (const text of [base, base.replace("\n\ndetection", "\ndetection")]) {
    const parsed = parseResumeText(text);
    assert.equal(parsed.data.experience?.length, 1);
    assert.equal(
      parsed.data.experience?.[0]?.description,
      "• Built an end-to-end firewall layer for adversarial prompt detection, while contributing to a FastAPI inference backend.\n• Built a second independent system."
    );
  }
});

test("separates an optional coding profile from the portfolio link", () => {
  const parsed = parseResumeText(`Example Person
person@example.com | +91 98765 43210 | leetcode.com/u/example | portfolio.example.dev

Experience
Software Engineer Jan 2025 - Present
Example Company
Built web applications.
`);

  assert.equal(parsed.data.personal?.codingProfile, "leetcode.com/u/example");
  assert.equal(parsed.data.personal?.portfolio, "portfolio.example.dev");
});
