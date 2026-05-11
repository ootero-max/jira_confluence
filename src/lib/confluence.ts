import type { ConfluenceSpace, JiraCredentials } from "./types";

function authHeader(creds: JiraCredentials): string {
  const token = Buffer.from(`${creds.email}:${creds.apiToken}`).toString("base64");
  return `Basic ${token}`;
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export class ConfluenceError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data?.errors?.length) {
      return data.errors
        .map((e: { title?: string; detail?: string }) => e.detail ?? e.title ?? "")
        .filter(Boolean)
        .join(", ");
    }
    if (data?.message) return data.message;
    return JSON.stringify(data);
  } catch {
    try {
      return await res.text();
    } catch {
      return res.statusText;
    }
  }
}

async function confluenceFetch(
  creds: JiraCredentials,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${normalizeBaseUrl(creds.baseUrl)}${path}`;
  return fetch(url, {
    ...init,
    headers: {
      Authorization: authHeader(creds),
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
}

export async function listSpaces(creds: JiraCredentials): Promise<ConfluenceSpace[]> {
  // v2 API
  const res = await confluenceFetch(creds, "/wiki/api/v2/spaces?limit=250");
  if (!res.ok) {
    throw new ConfluenceError(await readError(res), res.status);
  }
  const data = await res.json();
  const results: Array<{ id: string; key: string; name: string; type?: string }> =
    data.results ?? [];
  return results
    .map((s) => ({ id: String(s.id), key: s.key, name: s.name, type: s.type }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface CreatePageInput {
  spaceId: string;
  title: string;
  storageBody: string;
  parentId?: string;
}

export async function createPage(
  creds: JiraCredentials,
  input: CreatePageInput,
): Promise<{ id: string; webuiLink: string }> {
  const body: Record<string, unknown> = {
    spaceId: input.spaceId,
    status: "current",
    title: input.title,
    body: {
      representation: "storage",
      value: input.storageBody,
    },
  };
  if (input.parentId) body.parentId = input.parentId;

  const res = await confluenceFetch(creds, "/wiki/api/v2/pages", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new ConfluenceError(await readError(res), res.status);
  }
  const data = await res.json();
  const webui: string | undefined = data?._links?.webui;
  return { id: String(data.id), webuiLink: webui ?? "" };
}

export interface PageSummary {
  id: string;
  title: string;
  versionNumber: number;
}

export async function getPage(
  creds: JiraCredentials,
  pageId: string,
): Promise<PageSummary> {
  const res = await confluenceFetch(
    creds,
    `/wiki/api/v2/pages/${encodeURIComponent(pageId)}`,
  );
  if (!res.ok) {
    throw new ConfluenceError(await readError(res), res.status);
  }
  const data = await res.json();
  const versionNumber: number = Number(data?.version?.number ?? 0);
  if (!Number.isFinite(versionNumber) || versionNumber < 1) {
    throw new ConfluenceError("Page response missing version.number", 502);
  }
  return {
    id: String(data.id),
    title: String(data.title ?? ""),
    versionNumber,
  };
}

export interface UpdatePageInput {
  pageId: string;
  title: string;
  storageBody: string;
  currentVersion: number;
}

export async function updatePage(
  creds: JiraCredentials,
  input: UpdatePageInput,
): Promise<{ id: string; webuiLink: string }> {
  const body = {
    id: input.pageId,
    status: "current",
    title: input.title,
    body: {
      representation: "storage",
      value: input.storageBody,
    },
    version: { number: input.currentVersion + 1 },
  };

  const res = await confluenceFetch(
    creds,
    `/wiki/api/v2/pages/${encodeURIComponent(input.pageId)}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    throw new ConfluenceError(await readError(res), res.status);
  }
  const data = await res.json();
  const webui: string | undefined = data?._links?.webui;
  return { id: String(data.id), webuiLink: webui ?? "" };
}
