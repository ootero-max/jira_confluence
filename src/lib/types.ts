export type Priority = "Highest" | "High" | "Medium" | "Low" | "Lowest";

export const PRIORITIES: Priority[] = ["Highest", "High", "Medium", "Low", "Lowest"];

export interface Story {
  id: string;
  summary: string;
  userStory: string;
  requirements: string;
  acceptanceCriteria: string;
  priority: Priority;
  labels: string[];
}

export interface Epic {
  id: string;
  name: string;
  goal: string;
  businessValue: string;
  priority: Priority;
  labels: string[];
  stories: Story[];
}

export interface ParseIssue {
  row: number;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export interface ParseResult {
  epics: Epic[];
  issues: ParseIssue[];
}

export interface JiraCredentials {
  baseUrl: string;
  email: string;
  apiToken: string;
}

export interface JiraProject {
  id: string;
  key: string;
  name: string;
}

export type PushStatus = "pending" | "creating" | "success" | "error" | "skipped";

export interface PushResultItem {
  kind: "epic" | "story";
  localId: string;
  parentLocalId?: string;
  summary: string;
  status: PushStatus;
  jiraKey?: string;
  error?: string;
  reason?: string;
}

export interface EpicMatch {
  localId: string;
  jiraKey: string;
  summary: string;
}

export interface StoryMatch {
  localId: string;
  parentLocalId: string;
  jiraKey: string;
  summary: string;
}

// ---------- Confluence ----------

export interface ConfluenceSpace {
  id: string;
  key: string;
  name: string;
  type?: string;
}

export interface DocPage {
  id: string;
  title: string;
  body: string; // markdown
  // When set, the push pipeline updates that existing Confluence page instead
  // of creating a new one. Parent + space are ignored for updates.
  targetPageId?: string;
}

export type SplitMode = "headings-h1" | "headings-h2" | "ai";

export type ConfluenceAction = "create" | "update";

export interface ConfluencePushItem {
  localId: string;
  title: string;
  status: PushStatus;
  action?: ConfluenceAction;
  pageId?: string;
  url?: string;
  error?: string;
  reason?: string;
}

export interface PushSummary {
  results: PushResultItem[];
  startedAt: number;
  finishedAt?: number;
}
