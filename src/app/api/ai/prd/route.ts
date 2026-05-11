import { resolveOpenAiKey } from "@/lib/serverEnv";
import type { Epic } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  apiKey?: string;
  model?: string;
  extraInstructions?: string;
  epics?: Epic[];
}

const SYSTEM_PROMPT = `You are a senior product manager. Given an epic and its user stories, produce a complete Product Requirements Document (PRD).

Rules:
- Pick a concise, descriptive title for the PRD (do NOT prefix it with "PRD:" — the title alone).
- Body must be GitHub-flavored Markdown using the following H2 sections, in this order, all present:
  1. ## Overview
  2. ## Problem Statement
  3. ## Goals & Non-Goals
  4. ## Target Users
  5. ## User Stories
  6. ## Functional Requirements
  7. ## Acceptance Criteria
  8. ## Success Metrics
  9. ## Out of Scope
  10. ## Risks & Open Questions
- Use the provided epic's name, goal, business value, and stories to ground the document. Do not invent facts; reason from what is given. If a section has nothing to draw from, write a single line stating the gap (e.g. "_To be defined._") rather than making things up.
- In the "User Stories" section, render each provided story with its summary, the user-story sentence ("As a … I want … so that …" when present), and its acceptance criteria as a sub-bullet list.
- Output ONLY valid JSON with the exact shape: {"title":"string","content":"string"}.
- No prose outside the JSON. No markdown code fences around the JSON.`;

function buildUserMessage(epic: Epic, extra: string): string {
  const lines: string[] = [];
  lines.push(`EPIC NAME: ${epic.name}`);
  if (epic.goal) lines.push(`EPIC GOAL: ${epic.goal}`);
  if (epic.businessValue) lines.push(`BUSINESS VALUE: ${epic.businessValue}`);
  if (epic.priority) lines.push(`PRIORITY: ${epic.priority}`);
  if (epic.labels?.length) lines.push(`LABELS: ${epic.labels.join(", ")}`);
  lines.push("");
  lines.push(`STORIES (${epic.stories.length}):`);
  for (const s of epic.stories) {
    lines.push(`- SUMMARY: ${s.summary}`);
    if (s.userStory) lines.push(`  USER STORY: ${s.userStory}`);
    if (s.requirements) lines.push(`  REQUIREMENTS: ${s.requirements}`);
    if (s.acceptanceCriteria)
      lines.push(`  ACCEPTANCE CRITERIA: ${s.acceptanceCriteria}`);
    if (s.priority) lines.push(`  PRIORITY: ${s.priority}`);
    if (s.labels?.length) lines.push(`  LABELS: ${s.labels.join(", ")}`);
  }
  if (extra.trim()) {
    lines.push("");
    lines.push(`EXTRA INSTRUCTIONS FROM USER: ${extra.trim()}`);
  }
  return lines.join("\n");
}

interface AiPrd {
  title: string;
  content: string;
}

function tryParsePrd(raw: string): AiPrd | null {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  try {
    const parsed = JSON.parse(text);
    const title =
      typeof parsed?.title === "string" ? parsed.title.trim() : "";
    const content =
      typeof parsed?.content === "string" ? parsed.content : "";
    if (!title) return null;
    return { title, content };
  } catch {
    return null;
  }
}

function validateEpics(body: Body): string | null {
  if (!Array.isArray(body.epics) || body.epics.length === 0)
    return "No epics to generate";
  for (const e of body.epics) {
    if (!e?.id) return "Epic missing id";
    if (!e?.name?.trim()) return `Epic ${e.id} has no name`;
  }
  return null;
}

async function generateOne(
  apiKey: string,
  model: string,
  epic: Epic,
  extra: string,
): Promise<AiPrd> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserMessage(epic, extra) },
      ],
    }),
  });

  if (!res.ok) {
    let detail = "";
    try {
      const data = await res.json();
      detail = data?.error?.message ?? JSON.stringify(data);
    } catch {
      detail = await res.text();
    }
    throw new Error(`OpenAI ${res.status}: ${detail}`);
  }
  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from model");
  const prd = tryParsePrd(content);
  if (!prd) throw new Error("Model didn't return valid JSON with title + content");
  return prd;
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const apiKey = resolveOpenAiKey(body.apiKey);
  if (!apiKey) {
    return Response.json({ error: "Missing OpenAI API key" }, { status: 400 });
  }
  const epicsError = validateEpics(body);
  if (epicsError) {
    return Response.json({ error: epicsError }, { status: 400 });
  }

  const model = body.model?.trim() || "gpt-4o-mini";
  const extra = body.extraInstructions ?? "";
  const epics = body.epics!;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        send({
          type: "init",
          model,
          total: epics.length,
          epics: epics.map((e) => ({ epicId: e.id, name: e.name })),
        });

        for (const epic of epics) {
          send({ type: "status", epicId: epic.id, status: "generating" });
          try {
            const prd = await generateOne(apiKey, model, epic, extra);
            send({
              type: "page",
              epicId: epic.id,
              title: prd.title,
              content: prd.content,
            });
          } catch (e) {
            send({
              type: "error",
              epicId: epic.id,
              error: e instanceof Error ? e.message : "Unknown error",
            });
          }
        }
        send({ type: "done" });
      } catch (e) {
        send({
          type: "fatal",
          error: e instanceof Error ? e.message : "Unknown error",
        });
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
