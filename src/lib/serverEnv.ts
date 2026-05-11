import type { JiraCredentials } from "./types";

export interface ServerEnvFlags {
  openaiKey: boolean;
  atlassianBaseUrl: boolean;
  atlassianEmail: boolean;
  atlassianApiToken: boolean;
}

function pick(name: string): string | undefined {
  const v = process.env[name];
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export function getServerEnvFlags(): ServerEnvFlags {
  return {
    openaiKey: !!pick("OPENAI_API_KEY"),
    atlassianBaseUrl: !!pick("ATLASSIAN_BASE_URL"),
    atlassianEmail: !!pick("ATLASSIAN_EMAIL"),
    atlassianApiToken: !!pick("ATLASSIAN_API_TOKEN"),
  };
}

// Env wins over body for each field individually.
export function resolveAtlassianCreds(
  body?: Partial<JiraCredentials>,
): JiraCredentials {
  return {
    baseUrl: pick("ATLASSIAN_BASE_URL") ?? (body?.baseUrl?.trim() ?? ""),
    email: pick("ATLASSIAN_EMAIL") ?? (body?.email?.trim() ?? ""),
    apiToken: pick("ATLASSIAN_API_TOKEN") ?? (body?.apiToken?.trim() ?? ""),
  };
}

export function resolveOpenAiKey(bodyKey?: string): string {
  return pick("OPENAI_API_KEY") ?? (bodyKey?.trim() ?? "");
}

export function validateAtlassianCreds(creds: JiraCredentials): string | null {
  if (!creds.baseUrl) return "Missing Atlassian base URL";
  if (!creds.email) return "Missing Atlassian email";
  if (!creds.apiToken) return "Missing Atlassian API token";
  try {
    const u = new URL(creds.baseUrl);
    if (!["http:", "https:"].includes(u.protocol))
      return "baseUrl must be http(s)";
  } catch {
    return "baseUrl is not a valid URL";
  }
  return null;
}
