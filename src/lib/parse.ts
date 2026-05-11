import Papa from "papaparse";
import type { Epic, ParseIssue, ParseResult, Priority, Story } from "./types";
import { PRIORITIES } from "./types";
import { isTextFormat, parseText } from "./textParse";

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

const HEADER_ALIASES: Record<string, string> = {
  // Flat format
  "epic name": "Epic Name",
  "epic": "Epic Name",
  "epic goal": "Epic Goal",
  "goal": "Epic Goal",
  "story summary": "Story Summary",
  "story": "Story Summary",
  "user story": "User Story",
  "acceptance criteria": "Acceptance Criteria",
  "ac": "Acceptance Criteria",
  "priority": "Priority",
  "labels": "Labels",
  "label": "Labels",
  "business value": "Business Value",
  "requirements": "Requirements",

  // Jira-export format
  "issue type": "Issue Type",
  "issuetype": "Issue Type",
  "type": "Issue Type",
  "epic key": "Epic Key",
  "story key": "Story Key",
  "key": "Story Key",
  "summary": "Summary",
  "component": "Component",
  "components": "Component",
};

function normalizePriority(raw: string | undefined): Priority {
  if (!raw) return "Medium";
  const v = raw.trim().toLowerCase();
  return PRIORITIES.find((p) => p.toLowerCase() === v) ?? "Medium";
}

function parseLabels(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
}

function makeId(prefix: string, n: number) {
  return `${prefix}-${n}`;
}

interface MutableEpic extends Omit<Epic, "stories"> {
  stories: Story[];
}

export function parseCsv(input: string): ParseResult {
  const issues: ParseIssue[] = [];
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      epics: [],
      issues: [{ row: 0, field: "input", message: "No data provided", severity: "error" }],
    };
  }

  // Auto-detect plain-text format (EPIC X — Name / Ticket Y — Name).
  if (isTextFormat(trimmed)) {
    return parseText(trimmed);
  }

  // If the input clearly isn't CSV-shaped (no commas in any of the first lines),
  // route to the text parser anyway so its error message is more helpful.
  const firstLines = trimmed.split(/\r?\n/).filter((l) => l.trim()).slice(0, 8);
  const hasAnyCommas = firstLines.some((l) => l.includes(","));
  if (!hasAnyCommas) {
    return parseText(trimmed);
  }

  const parsed = Papa.parse<Record<string, string>>(trimmed, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => {
      const norm = normalizeHeader(h);
      return HEADER_ALIASES[norm] ?? h.trim();
    },
  });

  for (const e of parsed.errors) {
    issues.push({
      row: (e.row ?? 0) + 2,
      field: "csv",
      message: e.message,
      severity: "warning",
    });
  }

  const headers = parsed.meta.fields ?? [];
  const isJiraExport = headers.includes("Issue Type");
  const hasEpicName = headers.includes("Epic Name");
  const hasFlatStory = headers.includes("Story Summary");
  const hasGenericSummary = headers.includes("Summary");

  if (!isJiraExport && !hasEpicName) {
    issues.push({
      row: 1,
      field: "header",
      message:
        'Couldn\'t recognize this as a backlog CSV. Expected either an "Issue Type" column (Jira export style) or an "Epic Name" column.',
      severity: "error",
    });
    return { epics: [], issues };
  }

  if (isJiraExport && !hasGenericSummary) {
    issues.push({
      row: 1,
      field: "header",
      message: 'Jira-export CSVs need a "Summary" column.',
      severity: "error",
    });
    return { epics: [], issues };
  }

  if (!isJiraExport && !hasFlatStory && !hasGenericSummary) {
    issues.push({
      row: 1,
      field: "header",
      message: 'Need a "Story Summary" (or "Summary") column.',
      severity: "error",
    });
    return { epics: [], issues };
  }

  const rows = parsed.data;
  const epicMap = new Map<string, MutableEpic>();
  let epicCounter = 0;
  let storyCounter = 0;

  function getOrCreateEpic(args: {
    groupKey: string;
    name: string;
    goal: string;
    businessValue?: string;
    priority: Priority;
    labels: string[];
  }): MutableEpic {
    let epic = epicMap.get(args.groupKey);
    if (!epic) {
      epicCounter++;
      epic = {
        id: makeId("epic", epicCounter),
        name: args.name || args.groupKey,
        goal: args.goal,
        businessValue: args.businessValue ?? "",
        priority: args.priority,
        labels: args.labels,
        stories: [],
      };
      epicMap.set(args.groupKey, epic);
    } else {
      if (args.goal && !epic.goal) epic.goal = args.goal;
      if (args.businessValue && !epic.businessValue) epic.businessValue = args.businessValue;
      if (args.name && epic.name === epic.id) epic.name = args.name;
      if (args.labels.length && epic.labels.length === 0) epic.labels = args.labels;
    }
    return epic;
  }

  rows.forEach((row, i) => {
    const rowNum = i + 2;

    if (isJiraExport) {
      const issueType = (row["Issue Type"] ?? "").trim().toLowerCase();
      const epicKey = (row["Epic Key"] ?? "").trim();
      const epicName = (row["Epic Name"] ?? "").trim();
      const summary = (row["Summary"] ?? "").trim();
      const userStory = (row["User Story"] ?? "").trim();
      const requirements = (row["Requirements"] ?? "").trim();
      const ac = (row["Acceptance Criteria"] ?? "").trim();
      const businessValue = (row["Business Value"] ?? "").trim();
      const priority = normalizePriority(row["Priority"]);
      const labels = parseLabels(row["Labels"]);

      if (!summary) {
        issues.push({
          row: rowNum,
          field: "Summary",
          message: "Empty Summary — row skipped",
          severity: "warning",
        });
        return;
      }

      const groupKey = epicKey || epicName;
      if (!groupKey) {
        issues.push({
          row: rowNum,
          field: "Epic Key/Name",
          message: "No Epic Key or Epic Name — row skipped",
          severity: "warning",
        });
        return;
      }

      if (issueType === "epic") {
        getOrCreateEpic({
          groupKey,
          name: epicName || summary,
          goal: summary,
          businessValue,
          priority,
          labels,
        });
        return;
      }

      // Story / Task / blank → treat as story under the epic
      const epic = getOrCreateEpic({
        groupKey,
        name: epicName || groupKey,
        goal: "",
        priority,
        labels: [],
      });
      storyCounter++;
      epic.stories.push({
        id: makeId("story", storyCounter),
        summary,
        userStory,
        requirements,
        acceptanceCriteria: ac,
        priority,
        labels,
      });
    } else {
      // Flat format
      const epicName = (row["Epic Name"] ?? "").trim();
      const epicGoal = (row["Epic Goal"] ?? "").trim();
      const businessValue = (row["Business Value"] ?? "").trim();
      const storySummary = (row["Story Summary"] ?? row["Summary"] ?? "").trim();
      const userStory = (row["User Story"] ?? "").trim();
      const requirements = (row["Requirements"] ?? "").trim();
      const ac = (row["Acceptance Criteria"] ?? "").trim();
      const priority = normalizePriority(row["Priority"]);
      const labels = parseLabels(row["Labels"]);

      if (!epicName) {
        issues.push({
          row: rowNum,
          field: "Epic Name",
          message: "Empty Epic Name — row skipped",
          severity: "warning",
        });
        return;
      }
      if (!storySummary) {
        issues.push({
          row: rowNum,
          field: "Story Summary",
          message: "Empty Story Summary — row skipped",
          severity: "warning",
        });
        return;
      }

      const epic = getOrCreateEpic({
        groupKey: epicName,
        name: epicName,
        goal: epicGoal,
        businessValue,
        priority,
        labels: [],
      });
      storyCounter++;
      epic.stories.push({
        id: makeId("story", storyCounter),
        summary: storySummary,
        userStory,
        requirements,
        acceptanceCriteria: ac,
        priority,
        labels,
      });
    }
  });

  if (epicMap.size === 0 && !issues.some((i) => i.severity === "error")) {
    issues.push({
      row: 0,
      field: "input",
      message: "No valid rows were found",
      severity: "error",
    });
  }

  return { epics: Array.from(epicMap.values()), issues };
}

export const EXAMPLE_CSV = `Issue Type,Epic Key,Epic Name,Story Key,Summary,User Story,Acceptance Criteria,Priority,Labels
Epic,DEMO-E01,User Authentication,,Allow secure access to the platform,,,,"plg,security"
Story,DEMO-E01,User Authentication,DEMO-E01-S01,Email login,"As a user, I want to sign in with my email so I can access my account","- Login form accepts email and password
- Valid credentials route to dashboard
- Invalid credentials show a clear error",High,"plg,security"
Story,DEMO-E01,User Authentication,DEMO-E01-S02,Forgot password,"As a user, I want to reset my password so I can recover my account","- Reset link is sent to a registered email
- Link expires after 1 hour
- Old password no longer works after reset",Medium,"plg,security"
Epic,DEMO-E02,Billing,,Enable subscription management,,,,"billing"
Story,DEMO-E02,Billing,DEMO-E02-S01,View invoices,"As a customer, I want to view past invoices so I can track spend","- Invoices list shows date, amount, status
- PDF download works
- Empty state for new customers",Medium,"billing"
Story,DEMO-E02,Billing,DEMO-E02-S02,Cancel subscription,"As a customer, I want to cancel my subscription so I am no longer charged","- Cancel CTA is visible in billing settings
- Confirmation modal explains end-of-period access
- Status updates to canceled after submit",High,"billing"
`;
