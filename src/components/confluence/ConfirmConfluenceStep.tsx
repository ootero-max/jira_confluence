"use client";

import { useState } from "react";
import { Send, X } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
import { useConfluenceStore } from "@/store/useConfluenceStore";
import { readNdjson } from "@/lib/ndjson";
import type { ConfluencePushItem, PushStatus } from "@/lib/types";

type PushEvent =
  | { type: "init"; results: ConfluencePushItem[] }
  | { type: "status"; localId: string; status: PushStatus }
  | {
      type: "result";
      localId: string;
      status: PushStatus;
      pageId?: string;
      url?: string;
      error?: string;
    }
  | { type: "done" }
  | { type: "fatal"; error: string };

export function ConfirmConfluenceStep() {
  const credentials = useAppStore((s) => s.credentials);
  const pages = useConfluenceStore((s) => s.pages);
  const spaces = useConfluenceStore((s) => s.spaces);
  const selectedSpaceId = useConfluenceStore((s) => s.selectedSpaceId);
  const parentPageId = useConfluenceStore((s) => s.parentPageId);
  const setStep = useConfluenceStore((s) => s.setStep);
  const setPushResults = useConfluenceStore((s) => s.setPushResults);
  const patchPushResult = useConfluenceStore((s) => s.patchPushResult);
  const setPushing = useConfluenceStore((s) => s.setPushing);
  const setPushStartedAt = useConfluenceStore((s) => s.setPushStartedAt);
  const setPushFinishedAt = useConfluenceStore((s) => s.setPushFinishedAt);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const space = spaces.find((s) => s.id === selectedSpaceId);

  async function push() {
    if (!space) return;
    setSubmitting(true);
    setPushing(true);
    setPushStartedAt(Date.now());
    setPushFinishedAt(null);

    const initial: ConfluencePushItem[] = pages.map((p) => ({
      localId: p.id,
      title: p.title,
      status: "pending",
    }));
    setPushResults(initial);
    setStep("results");

    let receivedDone = false;
    try {
      const res = await fetch("/api/confluence/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials,
          spaceId: space.id,
          parentId: parentPageId || undefined,
          pages,
        }),
      });

      if (!res.ok || !res.body) {
        let errMsg = `Push failed (${res.status})`;
        try {
          const err = await res.json();
          if (err?.error) errMsg = err.error;
        } catch {
          /* ignore */
        }
        setPushResults(initial.map((r) => ({ ...r, status: "error", error: errMsg })));
        return;
      }

      for await (const event of readNdjson<PushEvent>(res.body)) {
        switch (event.type) {
          case "init":
            setPushResults(event.results);
            break;
          case "status":
            patchPushResult(event.localId, { status: event.status });
            break;
          case "result":
            patchPushResult(event.localId, {
              status: event.status,
              pageId: event.pageId,
              url: event.url,
              error: event.error,
            });
            break;
          case "done":
            receivedDone = true;
            break;
          case "fatal":
            setPushResults(
              initial.map((r) => ({ ...r, status: "error", error: event.error })),
            );
            receivedDone = true;
            break;
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Push failed";
      setPushResults(initial.map((r) => ({ ...r, status: "error", error: msg })));
    } finally {
      if (!receivedDone) {
        const cur = useConfluenceStore.getState().pushResults;
        const updated = cur.map((r) =>
          r.status === "pending" || r.status === "creating"
            ? { ...r, status: "error" as PushStatus, error: "Connection lost" }
            : r,
        );
        setPushResults(updated);
      }
      setPushFinishedAt(Date.now());
      setSubmitting(false);
      setPushing(false);
    }
  }

  return (
    <>
      <Card className="fade-in">
        <CardHeader>
          <h2 className="text-lg font-semibold">Confirm & push</h2>
          <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
            One Confluence page will be created per item below. Markdown is converted to Confluence storage format on push.
          </p>
        </CardHeader>

        <CardBody className="space-y-4">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <Stat
                label="Space"
                value={space ? `[${space.key}] ${space.name}` : "—"}
              />
              <Stat label="Parent page" value={parentPageId || "Space root"} />
              <Stat label="Pages" value={String(pages.length)} />
            </div>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-auto pr-1">
            {pages.map((p, i) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3"
              >
                <Badge tone="neutral" className="font-mono text-[10px]">
                  #{i + 1}
                </Badge>
                <span className="truncate text-sm font-medium flex-1">{p.title}</span>
                <span className="text-xs text-[var(--color-fg-subtle)]">
                  {p.body.length.toLocaleString()} chars
                </span>
              </div>
            ))}
          </div>
        </CardBody>

        <CardFooter>
          <Button variant="ghost" onClick={() => setStep("connect")}>Back</Button>
          <Button
            variant="primary"
            leftIcon={<Send className="h-4 w-4" />}
            onClick={() => setConfirmOpen(true)}
            disabled={!space || pages.length === 0}
          >
            Push {pages.length} page{pages.length === 1 ? "" : "s"} to Confluence
          </Button>
        </CardFooter>
      </Card>

      {confirmOpen && (
        <ConfirmModal
          space={space ? `[${space.key}] ${space.name}` : "—"}
          count={pages.length}
          submitting={submitting}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            push();
          }}
        />
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--color-fg-subtle)]">
        {label}
      </div>
      <div className="mt-0.5 font-medium truncate">{value}</div>
    </div>
  );
}

function ConfirmModal({
  space,
  count,
  submitting,
  onCancel,
  onConfirm,
}: {
  space: string;
  count: number;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm fade-in"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
      >
        <div className="flex items-start justify-between p-5 border-b border-[var(--color-border)]">
          <div>
            <h3 className="text-base font-semibold">Push to Confluence?</h3>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              {count} page{count === 1 ? "" : "s"} will be created in {space}.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="text-[var(--color-fg-subtle)] hover:text-[var(--color-fg)]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[var(--color-border)]">
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} loading={submitting}>
            Yes, create {count} page{count === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    </div>
  );
}
