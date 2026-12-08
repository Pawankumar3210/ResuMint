export function buildUniqueResumeName(existingNames: string[], desiredName: string): string {
  const base = desiredName.trim() || "Untitled Resume";
  const existing = new Set(existingNames.map((name) => name.trim().toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;

  let suffix = 2;
  while (existing.has(`${base} (${suffix})`.toLowerCase())) suffix += 1;
  return `${base} (${suffix})`;
}
