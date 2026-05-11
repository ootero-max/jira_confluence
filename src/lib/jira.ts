import type { JiraCredentials, JiraProject, Priority } from "./types";

function authHeader(creds: JiraCredentials): string {
  const token = Buffer.from(`${creds.email}:${creds.apiToken}`).toString("base64");
  return `Basic ${token}`;
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export class JiraError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function jiraFetch(
  creds: JiraCredentials,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${normalizeBaseUrl(creds.baseUrl)}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: authHeader(creds),
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data?.errorMessages?.length) return data.errorMessages.join(", ");
    if (data?.errors) return Object.values(data.errors).join(", ");
    return JSON.stringify(data);
  } catch {
    try {
      return await res.text();
    } catch {
      return res.statusText;
    }
  }
}

export async function listProjects(creds: JiraCredentials): Promise<JiraProject[]> {
  const res = await jiraFetch(creds, "/rest/api/3/project/search?maxResults=100&orderBy=name");
  if (!res.ok) {
    throw new JiraError(await readError(res), res.status);
  }
  const data = await res.json();
  const values: Array<{ id: string; key: string; name: string }> = data.values ?? [];
  return values.map((p) => ({ id: p.id, key: p.key, name: p.name }));
}

type AdfNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: AdfNode[];
  text?: string;
};

type AdfDoc = { type: "doc"; version: 1; content: AdfNode[] };

function textToAdf(text: string): AdfDoc | undefined {
  if (!text.trim()) return undefined;
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return {
    type: "doc",
    version: 1,
    content: paragraphs.map((p) => ({
      type: "paragraph",
      content: [{ type: "text", text: p }],
    })),
  };
}

function bodyToAdfNodes(body: string): AdfNode[] {
  const lines = body.split("\n").map((l) => l.replace(/\s+$/, ""));
  const nodes: AdfNode[] = [];
  let bulletItems: AdfNode[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const text = paragraphLines.join(" ").trim();
    if (text) nodes.push({ type: "paragraph", content: [{ type: "text", text }] });
    paragraphLines = [];
  };

  const flushBullets = () => {
    if (bulletItems.length === 0) return;
    nodes.push({ type: "bulletList", content: bulletItems });
    bulletItems = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushBullets();
      continue;
    }
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      bulletItems.push({
        type: "listItem",
        content: [
          { type: "paragraph", content: [{ type: "text", text: bullet[1].trim() }] },
        ],
      });
    } else {
      flushBullets();
      paragraphLines.push(line);
    }
  }
  flushParagraph();
  flushBullets();
  return nodes;
}

function buildDescription(parts: Array<{ heading: string; body: string }>): AdfDoc | undefined {
  const blocks: AdfNode[] = [];
  for (const part of parts) {
    if (!part.body.trim()) continue;
    blocks.push({
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: part.heading }],
    });
    blocks.push(...bodyToAdfNodes(part.body));
  }
  if (blocks.length === 0) return undefined;
  return { type: "doc", version: 1, content: blocks };
}

interface CreateIssueInput {
  projectKey: string;
  issueTypeName: "Epic" | "Story";
  summary: string;
  description?: AdfDoc;
  priority?: Priority;
  parentKey?: string;
  labels?: string[];
}

export async function createIssue(
  creds: JiraCredentials,
  input: CreateIssueInput,
): Promise<{ key: string; id: string }> {
  const fields: Record<string, unknown> = {
    project: { key: input.projectKey },
    issuetype: { name: input.issueTypeName },
    summary: input.summary,
  };
  if (input.description) fields.description = input.description;
  if (input.priority) fields.priority = { name: input.priority };
  if (input.parentKey) fields.parent = { key: input.parentKey };
  if (input.labels && input.labels.length) fields.labels = input.labels;

  const res = await jiraFetch(creds, "/rest/api/3/issue", {
    method: "POST",
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    throw new JiraError(await readError(res), res.status);
  }
  const data = await res.json();
  return { key: data.key, id: data.id };
}

interface SearchedIssue {
  key: string;
  fields: { summary?: string; parent?: { key?: string } };
}

async function searchJqlAll(
  creds: JiraCredentials,
  jql: string,
  fields: string[],
): Promise<SearchedIssue[]> {
  const all: SearchedIssue[] = [];
  let nextPageToken: string | undefined;
  let safety = 50;
  do {
    const body: Record<string, unknown> = { jql, fields, maxResults: 100 };
    if (nextPageToken) body.nextPageToken = nextPageToken;
    const res = await jiraFetch(creds, "/rest/api/3/search/jql", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new JiraError(await readError(res), res.status);
    }
    const data = await res.json();
    const issues: SearchedIssue[] = data.issues ?? [];
    all.push(...issues);
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && --safety > 0);
  return all;
}

function quoteJql(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function chunk<T>(arr: T[], size: number): T[][] {
  if (size <= 0) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export interface ExistingEpic {
  key: string;
  summary: string;
}

export async function searchEpicsInProject(
  creds: JiraCredentials,
  projectKey: string,
): Promise<ExistingEpic[]> {
  const jql = `project = ${quoteJql(projectKey)} AND issuetype = Epic ORDER BY created DESC`;
  const issues = await searchJqlAll(creds, jql, ["summary"]);
  return issues
    .map((i) => ({ key: i.key, summary: (i.fields.summary ?? "").trim() }))
    .filter((i) => i.summary);
}

export interface ExistingStory {
  key: string;
  summary: string;
  parentKey: string;
}

export async function searchStoriesUnderEpics(
  creds: JiraCredentials,
  projectKey: string,
  epicKeys: string[],
): Promise<ExistingStory[]> {
  if (epicKeys.length === 0) return [];
  const out: ExistingStory[] = [];
  for (const batch of chunk(epicKeys, 50)) {
    const list = batch.map(quoteJql).join(", ");
    const jql = `project = ${quoteJql(projectKey)} AND issuetype = Story AND parent in (${list})`;
    const issues = await searchJqlAll(creds, jql, ["summary", "parent"]);
    for (const i of issues) {
      const summary = (i.fields.summary ?? "").trim();
      const parentKey = i.fields.parent?.key ?? "";
      if (summary && parentKey) out.push({ key: i.key, summary, parentKey });
    }
  }
  return out;
}

export { textToAdf, buildDescription };
