import { ConfluenceError, createPage, getPage, updatePage } from "@/lib/confluence";
import { markdownToStorage } from "@/lib/markdown";
import { resolveAtlassianCreds, validateAtlassianCreds } from "@/lib/serverEnv";
import type {
  ConfluenceAction,
  ConfluencePushItem,
  DocPage,
  JiraCredentials,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

interface Body {
  credentials?: Partial<JiraCredentials>;
  spaceId?: string;
  parentId?: string;
  pages?: DocPage[];
}

function errorMessage(e: unknown): string {
  if (e instanceof ConfluenceError) return `Confluence ${e.status}: ${e.message}`;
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
  if (!Array.isArray(body.pages) || body.pages.length === 0)
    return Response.json({ error: "No pages to push" }, { status: 400 });

  const pages = body.pages;
  const hasCreates = pages.some((p) => !p.targetPageId);
  if (hasCreates && !body.spaceId?.trim())
    return Response.json({ error: "Missing spaceId" }, { status: 400 });

  const spaceId = body.spaceId?.trim() ?? "";
  const parentId = body.parentId?.trim() || undefined;
  const baseUrl = creds.baseUrl.replace(/\/+$/, "");

  const initial: ConfluencePushItem[] = pages.map((p) => ({
    localId: p.id,
    title: p.title,
    status: "pending",
    action: p.targetPageId ? "update" : "create",
  }));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        send({
          type: "init",
          results: initial,
          totals: { toCreate: pages.length, skipped: 0 },
        });

        for (const page of pages) {
          const action: ConfluenceAction = page.targetPageId ? "update" : "create";
          send({ type: "status", localId: page.id, status: "creating", action });
          try {
            if (!page.title.trim()) {
              throw new Error("Title is empty");
            }
            const storageBody = markdownToStorage(page.body || "");
            let resultPage: { id: string; webuiLink: string };
            if (action === "update") {
              const current = await getPage(creds, page.targetPageId!.trim());
              resultPage = await updatePage(creds, {
                pageId: current.id,
                title: page.title.trim(),
                storageBody,
                currentVersion: current.versionNumber,
              });
            } else {
              resultPage = await createPage(creds, {
                spaceId,
                title: page.title.trim(),
                storageBody,
                parentId,
              });
            }
            const url = resultPage.webuiLink
              ? `${baseUrl}/wiki${resultPage.webuiLink}`
              : "";
            send({
              type: "result",
              localId: page.id,
              status: "success",
              action,
              pageId: resultPage.id,
              url,
            });
          } catch (e) {
            send({
              type: "result",
              localId: page.id,
              status: "error",
              action,
              error: errorMessage(e),
            });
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
