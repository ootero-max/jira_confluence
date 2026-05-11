import { resolveOpenAiKey } from "@/lib/serverEnv";
import type { Epic, Priority, Story } from "@/lib/types";
import { PRIORITIES } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export type RefineMode = "freeform" | "rough-list";

interface Body {
  apiKey?: string;
  model?: string;
  mode?: RefineMode;
  input?: string;
  extraInstructions?: string;
}

const SYSTEM_PROMPT = `You refine raw product ideas and rough user stories into a clean, push-ready backlog.

INPUT MODES:
- "freeform": the user pasted a brainstorm or notes. Extract every distinct user-facing need and turn each into a story. Cluster related stories under named epics.
- "rough-list": the user pasted one story per line (or a basic CSV). Polish each existing item 1:1 — do NOT invent new stories. Group them into epics where natural; otherwise put them under a single epic.

FOR EACH STORY, PRODUCE:
- "summary": specific, outcome-focused title (max ~12 words). Avoid filler like "ability to".
- "userStory": classic format "As a <persona>, I want <capability>, so that <outcome>."
- "requirements": concise bullet list (one per line, prefixed with "- ") of the concrete things that must be true.
- "acceptanceCriteria": Gherkin BDD scenarios. Use this exact form, one scenario per line group:
    Scenario: <name>
    Given <context>
    When <action>
    Then <expected outcome>
  Include multiple scenarios when the story has distinct happy/sad paths. Separate scenarios with a blank line.
- "priority": one of "Highest" | "High" | "Medium" | "Low" | "Lowest". Default to "Medium" unless the input is explicit.
- "labels": up to 4 short, relevant labels (lowercase, kebab-case). Empty array is OK.

FOR EACH EPIC:
- "name": short, theme-level (e.g., "Account Management").
- "goal": one sentence describing the user-facing goal.
- "businessValue": one sentence on why it matters.
- "priority": one of the five values above.
- "labels": up to 4.

RULES:
- Be faithful to the input. Do not fabricate stories or features that aren't implied.
- Tighten language. Cut hedges ("perhaps", "maybe"). Prefer active voice.
- Output ONLY valid JSON, exact shape:
  {"epics":[{"name":"","goal":"","businessValue":"","priority":"Medium","labels":[],"stories":[{"summary":"","userStory":"","requirements":"","acceptanceCriteria":"","priority":"Medium","labels":[]}]}]}
- No prose or markdown fences around the JSON.`;

function buildUserMessage(mode: RefineMode, input: string, extra: string): string {
  const lines: string[] = [];
  lines.push(`MODE: ${mode}`);
  lines.push("");
  lines.push("INPUT:");
  lines.push(input.trim());
  if (extra.trim()) {
    lines.push("");
    lines.push(`EXTRA INSTRUCTIONS: ${extra.trim()}`);
  }
  return lines.join("\n");
}

function normalizePriority(raw: unknown): Priority {
  if (typeof raw !== "string") return "Medium";
  const v = raw.trim();
  const match = PRIORITIES.find((p) => p.toLowerCase() === v.toLowerCase());
  return match ?? "Medium";
}

function normalizeLabels(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter(Boolean)
    .slice(0, 4);
}

function makeId(prefix: string, n: number): string {
  return `${prefix}-${Date.now().toString(36)}-${n}`;
}

interface RawEpic {
  name?: unknown;
  goal?: unknown;
  businessValue?: unknown;
  priority?: unknown;
  labels?: unknown;
  stories?: unknown[];
}
interface RawStory {
  summary?: unknown;
  userStory?: unknown;
  requirements?: unknown;
  acceptanceCriteria?: unknown;
  priority?: unknown;
  labels?: unknown;
}

function tryParseEpics(raw: string): Epic[] | null {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const rawEpics = (parsed as { epics?: unknown[] })?.epics;
  if (!Array.isArray(rawEpics)) return null;

  const epics: Epic[] = [];
  let epicCounter = 0;
  let storyCounter = 0;
  for (const re of rawEpics as RawEpic[]) {
    const name = typeof re?.name === "string" ? re.name.trim() : "";
    if (!name) continue;
    const stories: Story[] = [];
    const rawStories = Array.isArray(re.stories) ? (re.stories as RawStory[]) : [];
    for (const rs of rawStories) {
      const summary = typeof rs?.summary === "string" ? rs.summary.trim() : "";
      if (!summary) continue;
      stories.push({
        id: makeId("rs", ++storyCounter),
        summary,
        userStory:
          typeof rs.userStory === "string" ? rs.userStory.trim() : "",
        requirements:
          typeof rs.requirements === "string" ? rs.requirements.trim() : "",
        acceptanceCriteria:
          typeof rs.acceptanceCriteria === "string"
            ? rs.acceptanceCriteria.trim()
            : "",
        priority: normalizePriority(rs.priority),
        labels: normalizeLabels(rs.labels),
      });
    }
    epics.push({
      id: makeId("re", ++epicCounter),
      name,
      goal: typeof re.goal === "string" ? re.goal.trim() : "",
      businessValue:
        typeof re.businessValue === "string" ? re.businessValue.trim() : "",
      priority: normalizePriority(re.priority),
      labels: normalizeLabels(re.labels),
      stories,
    });
  }
  return epics.length > 0 ? epics : null;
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
  if (!body.input?.trim()) {
    return Response.json({ error: "Missing input" }, { status: 400 });
  }
  const mode: RefineMode = body.mode === "rough-list" ? "rough-list" : "freeform";
  const model = body.model?.trim() || "gpt-4o-mini";
  const extra = body.extraInstructions ?? "";

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        send({ type: "init", model, mode });
        send({ type: "status", status: "calling-model" });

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
              {
                role: "user",
                content: buildUserMessage(mode, body.input!, extra),
              },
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
          send({ type: "fatal", error: `OpenAI ${res.status}: ${detail}` });
          return;
        }

        const data = await res.json();
        const content: string | undefined =
          data?.choices?.[0]?.message?.content;
        if (!content) {
          send({ type: "fatal", error: "Empty response from model" });
          return;
        }

        send({ type: "status", status: "parsing" });
        const epics = tryParseEpics(content);
        if (!epics) {
          send({
            type: "fatal",
            error:
              "Model didn't return valid JSON in the expected shape. Try refining your input or rephrasing.",
          });
          return;
        }

        for (const epic of epics) {
          send({ type: "epic", epic });
        }
        send({
          type: "done",
          totals: {
            epics: epics.length,
            stories: epics.reduce((n, e) => n + e.stories.length, 0),
          },
        });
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
