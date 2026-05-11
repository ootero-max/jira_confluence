import type { Epic, ParseIssue, ParseResult, Story } from "./types";

// Header lines may carry Markdown decorations (#, ##, **, *), surrounding spaces,
// or Unicode dashes/colon as the separator. We strip the decorations first.
//
// PARSER patterns (permissive): may have an optional dash/colon, accept any name.
// DETECTION patterns (strict): require an explicit separator AND whitespace after it,
// so that "Epic Goal:" does NOT look like an EPIC header.
const EPIC_RE = /^EPIC\s+([\w.\-/]+)\s*[\p{Pd}:]?\s*(.+?)\s*$/iu;
const TICKET_RE = /^(?:Ticket|Story|Task)\s+([\w.\-/]+)\s*[\p{Pd}:]?\s*(.+?)\s*$/iu;

const STRICT_EPIC_RE = /^EPIC\s+([\w.\-/]+)\s*[\p{Pd}:]\s+(\S.*?)\s*$/iu;
const STRICT_TICKET_RE =
  /^(?:Ticket|Story|Task)\s+([\w.\-/]+)\s*[\p{Pd}:]\s+(\S.*?)\s*$/iu;

const EPIC_GOAL_RE = /^epic\s+goal\s*:?\s*$/i;
const BUSINESS_VALUE_RE = /^business\s+value\s*:?\s*$/i;
const USER_STORY_RE = /^user\s+story\s*:?\s*$/i;
const REQUIREMENTS_RE = /^requirements\s*:?\s*$/i;
const AC_RE = /^acceptance\s+criteria\s*:?\s*$/i;

// Strip leading Markdown markers (#, ##, ###), surrounding bold/italic markers,
// blockquote >, and any zero-width / NBSP characters that survive trim().
function cleanHeader(line: string): string {
  return line
    .replace(/[​‌‍﻿]/g, "")
    .replace(/ /g, " ")
    .replace(/^\s*>+\s*/, "")
    .replace(/^\s*#+\s*/, "")
    .replace(/^\s*\*\*\s*/, "")
    .replace(/\s*\*\*\s*$/, "")
    .replace(/^\s*\*\s*/, "")
    .replace(/\s*\*\s*$/, "")
    .replace(/^\s*__\s*/, "")
    .replace(/\s*__\s*$/, "")
    .trim();
}

type EpicSection = "goal" | "businessValue";
type StorySection = "userStory" | "requirements" | "ac";

interface MutableStory extends Omit<Story, "id"> {
  id: string;
}
interface MutableEpic extends Omit<Epic, "id" | "stories"> {
  id: string;
  stories: MutableStory[];
}

function bulletize(lines: string[]): string {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `- ${l.replace(/^[-*•]\s*/, "")}`)
    .join("\n");
}

function paragraphize(lines: string[]): string {
  // Trim outer empties, collapse multiple blanks to one blank between paragraphs.
  const out: string[] = [];
  let blankRun = 0;
  let started = false;
  for (const raw of lines) {
    const t = raw.replace(/\s+$/, "");
    if (!t.trim()) {
      if (started) blankRun++;
      continue;
    }
    if (started && blankRun > 0) out.push("");
    blankRun = 0;
    started = true;
    out.push(t);
  }
  return out.join("\n").trim();
}

function isSectionMarker(line: string): boolean {
  return (
    EPIC_GOAL_RE.test(line) ||
    BUSINESS_VALUE_RE.test(line) ||
    USER_STORY_RE.test(line) ||
    REQUIREMENTS_RE.test(line) ||
    AC_RE.test(line)
  );
}

function looksLikeEpicHeader(line: string): boolean {
  if (isSectionMarker(line)) return false;
  if (STRICT_EPIC_RE.test(line) || STRICT_TICKET_RE.test(line)) return true;
  // Fallback: permissive match, but only if the line doesn't contain commas
  // (otherwise we'd false-positive on flat CSV header rows).
  if (line.includes(",")) return false;
  return EPIC_RE.test(line) || TICKET_RE.test(line);
}

export function isTextFormat(input: string): boolean {
  const lines = input
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => cleanHeader(l))
    .filter(Boolean);
  for (const line of lines) {
    if (looksLikeEpicHeader(line)) return true;
  }
  return false;
}

export function parseText(input: string): ParseResult {
  const issues: ParseIssue[] = [];
  const text = input.replace(/\r\n/g, "\n");
  const lines = text.split("\n");

  const epics: MutableEpic[] = [];
  let currentEpic: MutableEpic | null = null;
  let currentStory: MutableStory | null = null;
  let epicSection: EpicSection | null = null;
  let storySection: StorySection | null = null;
  let buf: string[] = [];

  let epicCounter = 0;
  let storyCounter = 0;

  function flush() {
    if (buf.length === 0) {
      return;
    }
    if (currentStory && storySection) {
      switch (storySection) {
        case "userStory":
          currentStory.userStory = paragraphize(buf);
          break;
        case "requirements":
          currentStory.requirements = bulletize(buf);
          break;
        case "ac":
          currentStory.acceptanceCriteria = bulletize(buf);
          break;
      }
    } else if (currentEpic && epicSection) {
      switch (epicSection) {
        case "goal":
          currentEpic.goal = paragraphize(buf);
          break;
        case "businessValue":
          currentEpic.businessValue = paragraphize(buf);
          break;
      }
    }
    buf = [];
  }

  function startEpic(name: string) {
    flush();
    epicCounter++;
    const epic: MutableEpic = {
      id: `epic-${epicCounter}`,
      name,
      goal: "",
      businessValue: "",
      priority: "Medium",
      labels: [],
      stories: [],
    };
    epics.push(epic);
    currentEpic = epic;
    currentStory = null;
    epicSection = null;
    storySection = null;
  }

  function startStory(rowNum: number, summary: string) {
    flush();
    if (!currentEpic) {
      issues.push({
        row: rowNum,
        field: "Ticket",
        message: "Ticket appeared before any EPIC; creating an Untitled epic to host it.",
        severity: "warning",
      });
      startEpic("Untitled Epic");
    }
    storyCounter++;
    const story: MutableStory = {
      id: `story-${storyCounter}`,
      summary,
      userStory: "",
      requirements: "",
      acceptanceCriteria: "",
      priority: "Medium",
      labels: [],
    };
    currentEpic!.stories.push(story);
    currentStory = story;
    epicSection = null;
    storySection = null;
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const cleaned = cleanHeader(rawLine);
    const rowNum = i + 1;

    // Section markers MUST be checked first — otherwise the lenient EPIC regex
    // would backtrack into "Epic Goal" / "Epic Goal:" and create spurious epics.
    if (EPIC_GOAL_RE.test(cleaned)) {
      flush();
      epicSection = "goal";
      storySection = null;
      continue;
    }
    if (BUSINESS_VALUE_RE.test(cleaned)) {
      flush();
      epicSection = "businessValue";
      storySection = null;
      continue;
    }
    if (USER_STORY_RE.test(cleaned)) {
      flush();
      storySection = "userStory";
      epicSection = null;
      continue;
    }
    if (REQUIREMENTS_RE.test(cleaned)) {
      flush();
      storySection = "requirements";
      epicSection = null;
      continue;
    }
    if (AC_RE.test(cleaned)) {
      flush();
      storySection = "ac";
      epicSection = null;
      continue;
    }

    const epicMatch = cleaned.match(EPIC_RE);
    if (epicMatch) {
      startEpic(epicMatch[2].trim());
      continue;
    }

    const ticketMatch = cleaned.match(TICKET_RE);
    if (ticketMatch) {
      startStory(rowNum, ticketMatch[2].trim());
      continue;
    }

    // Accumulate content
    buf.push(rawLine);
  }
  flush();

  if (epics.length === 0) {
    issues.push({
      row: 0,
      field: "input",
      message:
        'No "EPIC X — Name" lines found. The text parser expects "EPIC <id> — <Name>" and optional "Ticket <id> — <Name>" headers.',
      severity: "error",
    });
    return { epics: [], issues };
  }

  // Validate per-epic
  for (const e of epics) {
    if (e.stories.length === 0) {
      issues.push({
        row: 0,
        field: e.name,
        message: `Epic "${e.name}" has no tickets.`,
        severity: "warning",
      });
    }
  }

  return { epics: epics as Epic[], issues };
}
