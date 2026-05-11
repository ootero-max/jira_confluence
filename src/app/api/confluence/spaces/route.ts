import { ConfluenceError, listSpaces } from "@/lib/confluence";
import { resolveAtlassianCreds, validateAtlassianCreds } from "@/lib/serverEnv";
import type { JiraCredentials } from "@/lib/types";

export const runtime = "nodejs";

interface Body {
  credentials?: Partial<JiraCredentials>;
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const creds = resolveAtlassianCreds(body.credentials);
  const error = validateAtlassianCreds(creds);
  if (error) {
    return Response.json({ error }, { status: 400 });
  }

  try {
    const spaces = await listSpaces(creds);
    return Response.json({ spaces });
  } catch (e) {
    if (e instanceof ConfluenceError) {
      return Response.json(
        { error: `Confluence: ${e.message}` },
        { status: e.status >= 400 && e.status < 600 ? e.status : 502 },
      );
    }
    return Response.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 },
    );
  }
}
