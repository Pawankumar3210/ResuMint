import type { AtsKeyword, AtsKeywordCategory } from "@/types/ats";
import type { Resume, SkillCategory, SkillCategoryConfig } from "@/types/resume";
import { normalizeSearch } from "./normalize";

const SKILL_CATEGORY_MAP: Partial<
  Record<AtsKeywordCategory, SkillCategory>
> = {
  language: "languages",
  framework: "frameworks",
  database: "tools",
  cloud: "tools",
  tool: "tools",
  data: "tools",
  concept: "other",
  methodology: "other",
  other: "other",
};

const SKILL_CATEGORY_LABEL_PATTERNS: Partial<
  Record<AtsKeywordCategory, RegExp[]>
> = {
  language: [/language|programming/i],
  framework: [/framework|librar/i, /machine learning|\bml\b|\bai\b/i],
  database: [/database|backend|data/i, /platform|tool/i],
  cloud: [/cloud|platform|tool|devops|infra/i, /backend|database/i],
  tool: [/tool|platform|devops|cloud|infra/i, /backend|database/i],
  data: [/data|analytics|database/i, /platform|tool/i],
  concept: [/concept|other/i, /skill/i],
  methodology: [/methodolog|concept|other/i, /skill/i],
  other: [/other|concept|general/i, /skill/i],
};

export function skillCategoryForKeyword(
  category: AtsKeywordCategory
): SkillCategory | null {
  return SKILL_CATEGORY_MAP[category] ?? null;
}

export function resolveSkillCategoryForKeyword(
  category: AtsKeywordCategory,
  skillCategories: SkillCategoryConfig[]
): SkillCategory | null {
  const preferred = skillCategoryForKeyword(category);
  if (!preferred || skillCategories.length === 0) return null;

  if (skillCategories.some((skillCategory) => skillCategory.id === preferred)) {
    return preferred;
  }

  const labelPatterns = SKILL_CATEGORY_LABEL_PATTERNS[category] ?? [];
  for (const pattern of labelPatterns) {
    const match = skillCategories.find((skillCategory) =>
      pattern.test(skillCategory.label)
    );
    if (match) return match.id;
  }

  return (
    skillCategories.find((skillCategory) => skillCategory.id === "other")?.id ??
    skillCategories[0].id
  );
}

export function canAddKeywordToSkills(
  keyword: AtsKeyword,
  resume: Resume
): boolean {
  if (keyword.coverage !== "none") return false;
  if (
    !resolveSkillCategoryForKeyword(
      keyword.category,
      resume.skillCategories ?? []
    )
  ) {
    return false;
  }

  const label = normalizeSearch(keyword.label);
  return !resume.skills.some(
    (skill) => normalizeSearch(skill.label) === label
  );
}
