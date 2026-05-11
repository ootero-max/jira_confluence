import type { DocPage } from "./types";

let counter = 0;
function makeId(prefix: string) {
  counter++;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

export function splitByHeading(doc: string, level: 1 | 2): DocPage[] {
  const text = doc.replace(/\r\n/g, "\n");
  const headingRe =
    level === 1 ? /^#\s+(.+?)\s*$/m : /^##\s+(.+?)\s*$/m;

  const lines = text.split("\n");
  const sections: { title: string; lines: string[] }[] = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    const m = headingRe.exec(line);
    if (m) {
      if (current) sections.push(current);
      current = { title: m[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      // Content before first heading — discarded if we have a heading later;
      // if no heading at all, treated as a single page.
    }
  }
  if (current) sections.push(current);

  if (sections.length === 0) {
    // No headings: one big page
    return [
      {
        id: makeId("page"),
        title: firstNonEmptyLine(text) || "Untitled",
        body: text.trim(),
      },
    ];
  }

  return sections.map((s) => ({
    id: makeId("page"),
    title: s.title || "Untitled",
    body: s.lines.join("\n").trim(),
  }));
}

function firstNonEmptyLine(s: string): string {
  for (const line of s.split("\n")) {
    const t = line.replace(/^#+\s*/, "").trim();
    if (t) return t.slice(0, 80);
  }
  return "";
}
