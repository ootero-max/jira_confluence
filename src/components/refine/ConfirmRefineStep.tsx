"use client";

import { useState } from "react";
import { ArrowRight, FolderTree, Layers, Send, X } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
import { useRefineStore } from "@/store/useRefineStore";
import { readNdjson } from "@/lib/ndjson";
import type { PushResultItem, PushStatus } from "@/lib/types";

type PushEvent =
  | { type: "init"; results: PushResultItem[]; totals: Record<string, number> }
  | { type: "status"; localId: string; status: PushStatus }
  | {
      type: "result";
      localId: string;
      status: PushStatus;
      jiraKey?: string;
      error?: string;
    }
  | { type: "done" }
  | { type: "fatal"; error: string };

export function ConfirmRefineStep() {
  const credentials = useAppStore((s) => s.credentials);
  const epics = useRefineStore((s) => s.epics);
  const projects = useRefineStore((s) => s.projects);
  const selectedProjectKey = useRefineStore((s) => s.selectedProjectKey);
  const epicLinkage = useRefineStore((s) => s.epicLinkage);
  const existingEpics = useRefineStore((s) => s.existingEpics);
  const selectedExistingEpicKey = useRefineStore(
    (s) => s.selectedExistingEpicKey,
  );
  const setStep = useRefineStore((s) => s.setStep);
  const setPushResults = useRefineStore((s) => s.setPushResults);
  const patchPushResult = useRefineStore((s) => s.patchPushResult);
  const setPushing = useRefineStore((s) => s.setPushing);
  const setPushStartedAt = useRefineStore((s) => s.setPushStartedAt);
  const setPushFinishedAt = useRefineStore((s) => s.setPushFinishedAt);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const project = projects.find((p) => p.key === selectedProjectKey);
  const totalStories = epics.reduce((acc, e) => acc + e.stories.length, 0);
  const attachToExisting = epicLinkage === "existing-epic";
  const chosenExistingEpic = attachToExisting
    ? existingEpics.find((e) => e.key === selectedExistingEpicKey)
    : undefined;

  // When attaching to an existing epic, every AI epic is treated as
  // already-existing (reused parent), so the push route skips creating
  // them and reparents stories to the chosen Jira epic key.
  const epicsToCreate = attachToExisting ? 0 : epics.length;
  const issuesToCreate = epicsToCreate + totalStories;

  async function push() {
    if (!project) return;
    setSubmitting(true);
    setPushing(true);
    setPushStartedAt(Date.now());
    setPushFinishedAt(null);

    const existingEpicKeys: Record<string, string> = {};
    if (attachToExisting && selectedExistingEpicKey) {
      for (const e of epics) existingEpicKeys[e.id] = selectedExistingEpicKey;
    }

    const initial: PushResultItem[] = [];
    for (const epic of epics) {
      const reuseKey = existingEpicKeys[epic.id];
      initial.push({
        kind: "epic",
        localId: epic.id,
        summary: epic.name,
        status: reuseKey ? "skipped" : "pending",
        jiraKey: reuseKey,
        reason: reuseKey ? "Attached to existing Epic" : undefined,
      });
      for (const story of epic.stories) {
        initial.push({
          kind: "story",
          localId: story.id,
          parentLocalId: epic.id,
          summary: story.summary,
          status: "pending",
        });
      }
    }
    setPushResults(initial);
    setStep("results");

    let receivedDone = false;
    try {
      const res = await fetch("/api/jira/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials,
          projectKey: project.key,
          epics,
          existingEpicKeys,
          skipStoryIds: [],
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
        setPushResults(
          initial.map((r) =>
            r.status === "skipped"
              ? r
              : { ...r, status: "error", error: errMsg },
          ),
        );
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
              jiraKey: event.jiraKey,
              error: event.error,
            });
            break;
          case "done":
            receivedDone = true;
            break;
          case "fatal":
            setPushResults(
              initial.map((r) =>
                r.status === "skipped"
                  ? r
                  : { ...r, status: "error", error: event.error },
              ),
            );
            receivedDone = true;
            break;
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Push failed";
      setPushResults(
        initial.map((r) =>
          r.status === "skipped" ? r : { ...r, status: "error", error: msg },
        ),
      );
    } finally {
      if (!receivedDone) {
        const cur = useRefineStore.getState().pushResults;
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

  const baseUrl = credentials.baseUrl.replace(/\/+$/, "");

  return (
    <>
      <Card className="fade-in">
        <CardHeader>
          <h2 className="text-lg font-semibold">Confirm & push</h2>
          <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
            {attachToExisting
              ? "All stories will be created as children of the chosen existing Epic. No new Epics will be created."
              : "AI-organized Epics will be created in your project, with their stories underneath."}
          </p>
        </CardHeader>

        <CardBody className="space-y-5">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-4">
              <Stat
                label="Project"
                value={project ? `[${project.key}] ${project.name}` : "—"}
              />
              <Stat
                label="Mode"
                value={
                  attachToExisting ? "Attach to existing" : "AI's epics"
                }
              />
              <Stat
                label="Epics to create"
                value={String(epicsToCreate)}
              />
              <Stat label="Stories to create" value={String(totalStories)} />
            </div>
            {attachToExisting && chosenExistingEpic && baseUrl && (
              <div className="mt-3 flex items-center gap-2 text-xs text-[var(--color-fg-muted)]">
                <FolderTree className="h-3.5 w-3.5" />
                <span>Parent epic:</span>
                <a
                  href={`${baseUrl}/browse/${chosenExistingEpic.key}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--color-accent-strong)] hover:underline"
                >
                  [{chosenExistingEpic.key}] {chosenExistingEpic.summary}
                </a>
              </div>
            )}
          </div>

          <div className="space-y-3 max-h-[420px] overflow-auto pr-1">
            {epics.map((epic) => (
              <div
                key={epic.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {attachToExisting ? (
                        <Badge tone="warning">
                          <FolderTree className="h-3 w-3" />
                          GROUPED
                        </Badge>
                      ) : (
                        <Badge tone="accent">
                          <Layers className="h-3 w-3" />
                          EPIC
                        </Badge>
                      )}
                      <span className="font-medium">{epic.name}</span>
                    </div>
                    {!attachToExisting && epic.goal && (
                      <p className="mt-1 text-sm text-[var(--color-fg-muted)] max-w-2xl">
                        {epic.goal}
                      </p>
                    )}
                  </div>
                  <Badge tone="neutral">{epic.priority}</Badge>
                </div>
                <ul className="mt-3 space-y-1.5 pl-2 border-l border-[var(--color-border)]">
                  {epic.stories.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center gap-2 pl-3 text-sm text-[var(--color-fg-muted)]"
                    >
                      <ArrowRight className="h-3 w-3 shrink-0 text-[var(--color-fg-subtle)]" />
                      <span className="text-[var(--color-fg)]">{s.summary}</span>
                      <Badge tone="neutral" className="ml-auto">
                        {s.priority}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CardBody>

        <CardFooter>
          <Button variant="ghost" onClick={() => setStep("connect")}>
            Back
          </Button>
          <Button
            variant="primary"
            leftIcon={<Send className="h-4 w-4" />}
            onClick={() => setConfirmOpen(true)}
            disabled={!project || issuesToCreate === 0}
          >
            {issuesToCreate === 0
              ? "Nothing to create"
              : `Push ${issuesToCreate} issue${issuesToCreate === 1 ? "" : "s"} to Jira`}
          </Button>
        </CardFooter>
      </Card>

      {confirmOpen && (
        <ConfirmModal
          project={project ? `[${project.key}] ${project.name}` : "—"}
          epicsToCreate={epicsToCreate}
          storiesToCreate={totalStories}
          attachToExisting={attachToExisting}
          parentEpicLabel={
            chosenExistingEpic
              ? `[${chosenExistingEpic.key}] ${chosenExistingEpic.summary}`
              : "—"
          }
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
  project,
  epicsToCreate,
  storiesToCreate,
  attachToExisting,
  parentEpicLabel,
  submitting,
  onCancel,
  onConfirm,
}: {
  project: string;
  epicsToCreate: number;
  storiesToCreate: number;
  attachToExisting: boolean;
  parentEpicLabel: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const total = epicsToCreate + storiesToCreate;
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
            <h3 className="text-base font-semibold">Push to Jira?</h3>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              {attachToExisting
                ? `This will create ${storiesToCreate} stor${storiesToCreate === 1 ? "y" : "ies"} under ${parentEpicLabel} in ${project}.`
                : `This will create ${total} new issue${total === 1 ? "" : "s"} in ${project}.`}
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
        <div className="p-5 text-sm space-y-2">
          {epicsToCreate > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--color-fg-muted)]">Epics to create</span>
              <span className="font-medium">{epicsToCreate}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[var(--color-fg-muted)]">Stories to create</span>
            <span className="font-medium">{storiesToCreate}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[var(--color-border)]">
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} loading={submitting}>
            Yes, create {total} issue{total === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    </div>
  );
}
