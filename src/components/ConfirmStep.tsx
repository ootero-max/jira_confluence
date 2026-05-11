"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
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

export function ConfirmStep() {
  const epics = useAppStore((s) => s.epics);
  const projects = useAppStore((s) => s.projects);
  const credentials = useAppStore((s) => s.credentials);
  const selectedKey = useAppStore((s) => s.selectedProjectKey);
  const setStep = useAppStore((s) => s.setStep);
  const setPushResults = useAppStore((s) => s.setPushResults);
  const patchPushResult = useAppStore((s) => s.patchPushResult);
  const setPushing = useAppStore((s) => s.setPushing);
  const setPushStartedAt = useAppStore((s) => s.setPushStartedAt);
  const setPushFinishedAt = useAppStore((s) => s.setPushFinishedAt);

  const skipDuplicates = useAppStore((s) => s.skipDuplicates);
  const setSkipDuplicates = useAppStore((s) => s.setSkipDuplicates);
  const dedupStatus = useAppStore((s) => s.dedupStatus);
  const dedupError = useAppStore((s) => s.dedupError);
  const dedupForProjectKey = useAppStore((s) => s.dedupForProjectKey);
  const epicMatches = useAppStore((s) => s.epicMatches);
  const storyMatches = useAppStore((s) => s.storyMatches);
  const setDedup = useAppStore((s) => s.setDedup);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const project = projects.find((p) => p.key === selectedKey);
  const totalStories = epics.reduce((acc, e) => acc + e.stories.length, 0);

  const epicMatchByLocalId = useMemo(() => {
    const m = new Map<string, { jiraKey: string; summary: string }>();
    for (const e of epicMatches) m.set(e.localId, { jiraKey: e.jiraKey, summary: e.summary });
    return m;
  }, [epicMatches]);

  const storyMatchByLocalId = useMemo(() => {
    const m = new Map<string, { jiraKey: string; summary: string }>();
    for (const s of storyMatches) m.set(s.localId, { jiraKey: s.jiraKey, summary: s.summary });
    return m;
  }, [storyMatches]);

  const epicsToCreate = epics.filter((e) =>
    skipDuplicates ? !epicMatchByLocalId.has(e.id) : true,
  ).length;
  const storiesToCreate = epics.reduce(
    (acc, e) =>
      acc +
      e.stories.filter((s) => (skipDuplicates ? !storyMatchByLocalId.has(s.id) : true)).length,
    0,
  );

  async function runDedupCheck() {
    if (!project) return;
    setDedup({ status: "checking", error: null, forProjectKey: project.key });
    try {
      const res = await fetch("/api/jira/check-duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentials, projectKey: project.key, epics }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "Duplicate check failed");
      }
      setDedup({
        status: "ready",
        error: null,
        epicMatches: data.epicMatches ?? [],
        storyMatches: data.storyMatches ?? [],
        forProjectKey: project.key,
      });
    } catch (e) {
      setDedup({
        status: "error",
        error: e instanceof Error ? e.message : "Duplicate check failed",
      });
    }
  }

  useEffect(() => {
    if (!project) return;
    if (dedupStatus === "checking") return;
    if (dedupStatus === "ready" && dedupForProjectKey === project.key) return;
    runDedupCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.key]);

  async function push() {
    if (!project) return;
    setSubmitting(true);
    setPushing(true);
    setPushStartedAt(Date.now());
    setPushFinishedAt(null);

    const existingEpicKeys: Record<string, string> = {};
    const skipStoryIds: string[] = [];
    if (skipDuplicates) {
      for (const m of epicMatches) existingEpicKeys[m.localId] = m.jiraKey;
      for (const m of storyMatches) skipStoryIds.push(m.localId);
    }

    const initial: PushResultItem[] = [];
    for (const epic of epics) {
      const reuse = skipDuplicates ? epicMatchByLocalId.get(epic.id) : undefined;
      initial.push({
        kind: "epic",
        localId: epic.id,
        summary: epic.name,
        status: reuse ? "skipped" : "pending",
        jiraKey: reuse?.jiraKey,
        reason: reuse ? "Already exists — reusing" : undefined,
      });
      for (const story of epic.stories) {
        const storyMatch = skipDuplicates ? storyMatchByLocalId.get(story.id) : undefined;
        initial.push({
          kind: "story",
          localId: story.id,
          parentLocalId: epic.id,
          summary: story.summary,
          status: storyMatch ? "skipped" : "pending",
          jiraKey: storyMatch?.jiraKey,
          reason: storyMatch ? "Already exists — skipping" : undefined,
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
          skipStoryIds,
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
            r.status === "skipped" ? r : { ...r, status: "error", error: errMsg },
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
        // stream cut off — mark anything still in flight as errored
        const cur = useAppStore.getState().pushResults;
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
            We checked your project for matches by summary. Existing epics will be reused as parents; existing stories will be skipped.
          </p>
        </CardHeader>

        <CardBody className="space-y-5">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
            <div className="grid gap-3 text-sm sm:grid-cols-4">
              <Stat label="Project" value={project ? `[${project.key}] ${project.name}` : "—"} />
              <Stat
                label="Epics to create"
                value={`${epicsToCreate} of ${epics.length}`}
              />
              <Stat
                label="Stories to create"
                value={`${storiesToCreate} of ${totalStories}`}
              />
              <Stat
                label="Skipped (already exist)"
                value={String(
                  (skipDuplicates ? epicMatches.length : 0) +
                    (skipDuplicates ? storyMatches.length : 0),
                )}
              />
            </div>
          </div>

          <DedupBanner
            status={dedupStatus}
            error={dedupError}
            epicMatchCount={epicMatches.length}
            storyMatchCount={storyMatches.length}
            skipDuplicates={skipDuplicates}
            onToggle={setSkipDuplicates}
            onRecheck={runDedupCheck}
          />

          <div className="space-y-3 max-h-[420px] overflow-auto pr-1">
            {epics.map((epic) => {
              const epicMatch = epicMatchByLocalId.get(epic.id);
              const epicWillSkip = skipDuplicates && !!epicMatch;
              return (
                <div
                  key={epic.id}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge tone="accent">EPIC</Badge>
                        <span className="font-medium">{epic.name}</span>
                        {epicWillSkip && (
                          <ExistsBadge baseUrl={baseUrl} jiraKey={epicMatch!.jiraKey} />
                        )}
                      </div>
                      {epic.goal && (
                        <p className="mt-1 text-sm text-[var(--color-fg-muted)] max-w-2xl">
                          {epic.goal}
                        </p>
                      )}
                    </div>
                    <Badge tone="neutral">{epic.priority}</Badge>
                  </div>
                  <ul className="mt-3 space-y-1.5 pl-2 border-l border-[var(--color-border)]">
                    {epic.stories.map((s) => {
                      const storyMatch = storyMatchByLocalId.get(s.id);
                      const willSkip = skipDuplicates && !!storyMatch;
                      return (
                        <li
                          key={s.id}
                          className="flex items-center gap-2 pl-3 text-sm text-[var(--color-fg-muted)]"
                        >
                          <ArrowRight className="h-3 w-3 shrink-0 text-[var(--color-fg-subtle)]" />
                          <span
                            className={
                              willSkip
                                ? "text-[var(--color-fg-muted)] line-through decoration-[var(--color-fg-subtle)]"
                                : "text-[var(--color-fg)]"
                            }
                          >
                            {s.summary}
                          </span>
                          {willSkip && (
                            <ExistsBadge baseUrl={baseUrl} jiraKey={storyMatch!.jiraKey} />
                          )}
                          <Badge tone="neutral" className="ml-auto">
                            {s.priority}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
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
            disabled={
              !project ||
              epics.length === 0 ||
              dedupStatus === "checking" ||
              epicsToCreate + storiesToCreate === 0
            }
          >
            {epicsToCreate + storiesToCreate === 0
              ? "Nothing to create"
              : `Push ${epicsToCreate + storiesToCreate} issues to Jira`}
          </Button>
        </CardFooter>
      </Card>

      {confirmOpen && (
        <ConfirmModal
          project={project ? `[${project.key}] ${project.name}` : "—"}
          epicsToCreate={epicsToCreate}
          storiesToCreate={storiesToCreate}
          skippedCount={
            skipDuplicates ? epicMatches.length + storyMatches.length : 0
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

function ExistsBadge({ baseUrl, jiraKey }: { baseUrl: string; jiraKey: string }) {
  return (
    <a
      href={baseUrl ? `${baseUrl}/browse/${jiraKey}` : undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded-full border border-[color-mix(in_oklch,var(--color-warning)_35%,transparent)] bg-[color-mix(in_oklch,var(--color-warning)_15%,transparent)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-warning)] hover:underline"
      title="Already exists in Jira"
    >
      Exists · {jiraKey}
      <ExternalLink className="h-2.5 w-2.5" />
    </a>
  );
}

function DedupBanner({
  status,
  error,
  epicMatchCount,
  storyMatchCount,
  skipDuplicates,
  onToggle,
  onRecheck,
}: {
  status: "idle" | "checking" | "ready" | "error";
  error: string | null;
  epicMatchCount: number;
  storyMatchCount: number;
  skipDuplicates: boolean;
  onToggle: (v: boolean) => void;
  onRecheck: () => void;
}) {
  if (status === "checking") {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-sm text-[var(--color-fg-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking Jira for duplicates…
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex items-start justify-between gap-3 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Duplicate check failed: {error}</span>
        </div>
        <button
          onClick={onRecheck}
          className="inline-flex items-center gap-1 text-xs underline hover:no-underline"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    );
  }
  const total = epicMatchCount + storyMatchCount;
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2.5 text-sm">
      <div className="flex items-start gap-2">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-success)]" />
        <div>
          {total === 0 ? (
            <span className="text-[var(--color-fg)]">
              No duplicates found in this project.
            </span>
          ) : (
            <>
              <span className="text-[var(--color-fg)]">
                Found {epicMatchCount} matching epic{epicMatchCount === 1 ? "" : "s"} and{" "}
                {storyMatchCount} matching stor{storyMatchCount === 1 ? "y" : "ies"}.
              </span>
              <span className="ml-1 text-[var(--color-fg-muted)]">
                {skipDuplicates
                  ? "They will be skipped; new stories will still link to existing epics."
                  : "They will be created as new issues anyway."}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {total > 0 && (
          <label className="inline-flex items-center gap-2 text-xs text-[var(--color-fg-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => onToggle(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--color-accent)] cursor-pointer"
            />
            Skip duplicates
          </label>
        )}
        <button
          onClick={onRecheck}
          className="inline-flex items-center gap-1 text-xs text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
          title="Re-check"
        >
          <RefreshCw className="h-3 w-3" />
          Re-check
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--color-fg-subtle)]">
        {label}
      </div>
      <div className="mt-0.5 font-medium">{value}</div>
    </div>
  );
}

function ConfirmModal({
  project,
  epicsToCreate,
  storiesToCreate,
  skippedCount,
  submitting,
  onCancel,
  onConfirm,
}: {
  project: string;
  epicsToCreate: number;
  storiesToCreate: number;
  skippedCount: number;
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
              This will create {total} new issue{total === 1 ? "" : "s"} in {project}.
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
          <div className="flex justify-between">
            <span className="text-[var(--color-fg-muted)]">Epics to create</span>
            <span className="font-medium">{epicsToCreate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-fg-muted)]">Stories to create</span>
            <span className="font-medium">{storiesToCreate}</span>
          </div>
          {skippedCount > 0 && (
            <div className="flex justify-between text-[var(--color-fg-subtle)]">
              <span>Skipped (already exist)</span>
              <span>{skippedCount}</span>
            </div>
          )}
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
