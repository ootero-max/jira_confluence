import { resolveOpenAiKey } from "@/lib/serverEnv";

export const runtime = "nodejs";
export const maxDuration = 120;

interface Body {
  apiKey?: string;
  document?: string;
  prompt?: string;
  model?: string;
}

interface AiPage {
  title: string;
  content: string;
}

const SYSTEM_PROMPT = `You split a long requirement document into a set of Confluence pages.

Rules:
- Respect the user's instruction about how to split.
- Each page must have a clear, descriptive title and self-contained content.
- Page content must be GitHub-flavored markdown. Preserve code blocks, lists, tables, and headings from the source.
- Do NOT invent content; reorganize and reformat existing material faithfully.
- Return ONLY valid JSON with the exact shape: {"pages":[{"title":"string","content":"string"}, ...]}
- No prose outside the JSON. No markdown fences around the JSON.`;

function buildUserMessage(prompt: string, document: string): string {
  const instruction = prompt.trim() || "Split the document into one page per top-level section.";
  return `INSTRUCTION:\n${instruction}\n\n---DOCUMENT---\n${document}`;
}

function tryParsePages(raw: string): AiPage[] | null {
  let text = raw.trim();
  // Strip surrounding code fences if present
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  try {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed?.pages) ? parsed.pages : null;
    if (!arr) return null;
    const out: AiPage[] = [];
    for (const p of arr) {
      const title = typeof p?.title === "string" ? p.title.trim() : "";
      const content = typeof p?.content === "string" ? p.content : "";
      if (title) out.push({ title, content });
    }
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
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
  if (!body.document?.trim()) {
    return Response.json({ error: "Missing document" }, { status: 400 });
  }

  const model = body.model?.trim() || "gpt-4o-mini";
  const userMessage = buildUserMessage(body.prompt ?? "", body.document);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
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
      return Response.json(
        { error: `OpenAI ${res.status}: ${detail}` },
        { status: res.status === 401 ? 401 : 502 },
      );
    }

    const data = await res.json();
    const content: string | undefined = data?.choices?.[0]?.message?.content;
    if (!content) {
      return Response.json({ error: "Empty response from model" }, { status: 502 });
    }
    const pages = tryParsePages(content);
    if (!pages) {
      return Response.json(
        {
          error:
            "Model didn't return valid JSON in the expected shape. Try a more explicit prompt.",
          raw: content.slice(0, 1500),
        },
        { status: 502 },
      );
    }
    return Response.json({ pages, model });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 },
    );
  }
}
