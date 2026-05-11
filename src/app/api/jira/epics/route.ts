import { JiraError, searchEpicsInProject } from "@/lib/jira";
import { resolveAtlassianCreds, validateAtlassianCreds } from "@/lib/serverEnv";
import type { JiraCredentials } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface Body {
  credentials?: Partial<JiraCredentials>;
  projectKey?: string;
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const creds = resolveAtlassianCreds(body.credentials);
  const credsError = validateAtlassianCreds(creds);
  if (credsError) return Response.json({ error: credsError }, { status: 400 });
  if (!body.projectKey?.trim())
    return Response.json({ error: "Missing projectKey" }, { status: 400 });

  try {
    const epics = await searchEpicsInProject(creds, body.projectKey);
    return Response.json({ epics });
  } catch (e) {
    if (e instanceof JiraError) {
      return Response.json(
        { error: `Jira: ${e.message}` },
        { status: e.status >= 400 && e.status < 600 ? e.status : 502 },
      );
    }
    return Response.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 },
    );
  }
}
