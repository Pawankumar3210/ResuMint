const CODING_PROFILE_LABELS: Record<string, string> = {
  "leetcode.com": "LeetCode",
  "hackerrank.com": "HackerRank",
  "codechef.com": "CodeChef",
  "codeforces.com": "Codeforces",
  "geeksforgeeks.org": "GeeksforGeeks",
  "kaggle.com": "Kaggle",
  "hackerearth.com": "HackerEarth",
  "topcoder.com": "TopCoder",
  "codingninjas.com": "Coding Ninjas",
  "codolio.com": "Codolio",
};

function normalizeHost(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "");
}

function matchedHost(value: string): string | undefined {
  const host = normalizeHost(value);
  return Object.keys(CODING_PROFILE_LABELS).find(
    (candidate) => host === candidate || host.startsWith(`${candidate}/`)
  );
}

export function isCodingProfileUrl(value: string): boolean {
  return Boolean(matchedHost(value));
}

export function isCodingProfileNetwork(value: string): boolean {
  const network = value.trim().toLowerCase().replace(/\s+/g, "");
  return Object.entries(CODING_PROFILE_LABELS).some(([host, label]) => {
    const compactLabel = label.toLowerCase().replace(/\s+/g, "");
    return network === compactLabel || network.includes(host.split(".")[0]);
  });
}

export function getCodingProfileLabel(value: string): string {
  const host = matchedHost(value);
  return host ? CODING_PROFILE_LABELS[host] : "Coding Profile";
}

export function getCodingProfileUsername(value: string): string {
  const clean = normalizeHost(value).replace(/[?#].*$/, "").replace(/\/+$/, "");
  const segments = clean.split("/").filter(Boolean);
  return segments.length > 1 ? segments[segments.length - 1] : "";
}
