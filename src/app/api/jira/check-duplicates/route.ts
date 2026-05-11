import {
  JiraError,
  searchEpicsInProject,
  searchStoriesUnderEpics,
} from "@/lib/jira";
import { resolveAtlassianCreds, validateAtlassianCreds } from "@/lib/serverEnv";
import type { Epic, JiraCredentials } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface Body {
  credentials?: Partial<JiraCredentials>;
  projectKey?: string;
  epics?: Epic[];
}

interface EpicMatch {
  localId: string;
  jiraKey: string;
  summary: string;
}
interface StoryMatch {
  localId: string;
  parentLocalId: string;
  jiraKey: string;
  summary: string;
}

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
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
  if (!Array.isArray(body.epics))
    return Response.json({ error: "Missing epics" }, { status: 400 });

  const projectKey = body.projectKey;
  const epics = body.epics;

  try {
    const existingEpics = await searchEpicsInProject(creds, projectKey);
    const epicByName = new Map<string, { key: string; summary: string }>();
    for (const e of existingEpics) {
      const k = norm(e.summary);
      if (!epicByName.has(k)) epicByName.set(k, e);
    }

    const epicMatches: EpicMatch[] = [];
    const matchedEpicKeys: string[] = [];
    const matchedEpicKeyByLocalId = new Map<string, string>();

    for (const ep of epics) {
      const m = epicByName.get(norm(ep.name));
      if (m) {
        epicMatches.push({ localId: ep.id, jiraKey: m.key, summary: m.summary });
        matchedEpicKeys.push(m.key);
        matchedEpicKeyByLocalId.set(ep.id, m.key);
      }
    }

    const existingStories =
      matchedEpicKeys.length > 0
        ? await searchStoriesUnderEpics(creds, projectKey, matchedEpicKeys)
        : [];

    const storyByParentAndSummary = new Map<string, { key: string; summary: string }>();
    for (const s of existingStories) {
      const k = `${s.parentKey}::${norm(s.summary)}`;
      if (!storyByParentAndSummary.has(k)) {
        storyByParentAndSummary.set(k, { key: s.key, summary: s.summary });
      }
    }

    const storyMatches: StoryMatch[] = [];
    for (const ep of epics) {
      const parentKey = matchedEpicKeyByLocalId.get(ep.id);
      if (!parentKey) continue;
      for (const story of ep.stories) {
        const k = `${parentKey}::${norm(story.summary)}`;
        const m = storyByParentAndSummary.get(k);
        if (m) {
          storyMatches.push({
            localId: story.id,
            parentLocalId: ep.id,
            jiraKey: m.key,
            summary: m.summary,
          });
        }
      }
    }

    return Response.json({
      epicMatches,
      storyMatches,
      counts: {
        existingEpics: existingEpics.length,
        epicsMatched: epicMatches.length,
        storiesMatched: storyMatches.length,
      },
    });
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
