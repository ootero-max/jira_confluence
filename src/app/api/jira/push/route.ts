import { JiraError, buildDescription, createIssue } from "@/lib/jira";
import { resolveAtlassianCreds, validateAtlassianCreds } from "@/lib/serverEnv";
import type { Epic, JiraCredentials, PushResultItem } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  credentials?: Partial<JiraCredentials>;
  projectKey?: string;
  epics?: Epic[];
  existingEpicKeys?: Record<string, string>;
  skipStoryIds?: string[];
}

function errorMessage(e: unknown): string {
  if (e instanceof JiraError) return `Jira ${e.status}: ${e.message}`;
  if (e instanceof Error) return e.message;
  return "Unknown error";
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
  if (!Array.isArray(body.epics) || body.epics.length === 0)
    return Response.json({ error: "No epics to push" }, { status: 400 });

  const projectKey = body.projectKey;
  const epics = body.epics;
  const existingEpicKeys = body.existingEpicKeys ?? {};
  const skipStoryIds = new Set(body.skipStoryIds ?? []);

  const initialResults: PushResultItem[] = [];
  for (const epic of epics) {
    const reuseKey = existingEpicKeys[epic.id];
    initialResults.push({
      kind: "epic",
      localId: epic.id,
      summary: epic.name,
      status: reuseKey ? "skipped" : "pending",
      jiraKey: reuseKey,
      reason: reuseKey ? "Already exists — reusing" : undefined,
    });
    for (const story of epic.stories) {
      const skipped = skipStoryIds.has(story.id);
      initialResults.push({
        kind: "story",
        localId: story.id,
        parentLocalId: epic.id,
        summary: story.summary,
        status: skipped ? "skipped" : "pending",
        reason: skipped ? "Already exists — skipping" : undefined,
      });
    }
  }

  const epicsToCreate = epics.filter((e) => !existingEpicKeys[e.id]).length;
  const storiesToCreate = epics.reduce(
    (acc, e) => acc + e.stories.filter((s) => !skipStoryIds.has(s.id)).length,
    0,
  );

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        send({
          type: "init",
          results: initialResults,
          totals: {
            epicsToCreate,
            storiesToCreate,
            toCreate: epicsToCreate + storiesToCreate,
            skipped:
              initialResults.filter((r) => r.status === "skipped").length,
          },
        });

        const epicKeyByLocalId = new Map<string, string>(
          Object.entries(existingEpicKeys),
        );

        for (const epic of epics) {
          if (existingEpicKeys[epic.id]) continue;
          send({ type: "status", localId: epic.id, status: "creating" });
          try {
            const description = buildDescription([
              { heading: "Goal", body: epic.goal },
              { heading: "Business Value", body: epic.businessValue },
            ]);
            const created = await createIssue(creds, {
              projectKey,
              issueTypeName: "Epic",
              summary: epic.name,
              description,
              priority: epic.priority,
              labels: epic.labels,
            });
            epicKeyByLocalId.set(epic.id, created.key);
            send({
              type: "result",
              localId: epic.id,
              status: "success",
              jiraKey: created.key,
            });
          } catch (e) {
            send({
              type: "result",
              localId: epic.id,
              status: "error",
              error: errorMessage(e),
            });
          }
        }

        for (const epic of epics) {
          const parentKey = epicKeyByLocalId.get(epic.id);
          for (const story of epic.stories) {
            if (skipStoryIds.has(story.id)) continue;
            if (!parentKey) {
              send({
                type: "result",
                localId: story.id,
                status: "error",
                error: "Skipped: parent epic was not created",
              });
              continue;
            }
            send({ type: "status", localId: story.id, status: "creating" });
            try {
              const description = buildDescription([
                { heading: "User Story", body: story.userStory },
                { heading: "Requirements", body: story.requirements },
                { heading: "Acceptance Criteria", body: story.acceptanceCriteria },
              ]);
              const created = await createIssue(creds, {
                projectKey,
                issueTypeName: "Story",
                summary: story.summary,
                description,
                priority: story.priority,
                parentKey,
                labels: story.labels,
              });
              send({
                type: "result",
                localId: story.id,
                status: "success",
                jiraKey: created.key,
              });
            } catch (e) {
              send({
                type: "result",
                localId: story.id,
                status: "error",
                error: errorMessage(e),
              });
            }
          }
        }

        send({ type: "done" });
      } catch (e) {
        send({ type: "fatal", error: errorMessage(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
