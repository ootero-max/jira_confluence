"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  MinusCircle,
  PartyPopper,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
import { useRefineStore } from "@/store/useRefineStore";
import type { PushResultItem, PushStatus } from "@/lib/types";

export function ResultsRefineView() {
  const results = useRefineStore((s) => s.pushResults);
  const pushing = useRefineStore((s) => s.pushing);
  const startedAt = useRefineStore((s) => s.pushStartedAt);
  const finishedAt = useRefineStore((s) => s.pushFinishedAt);
  const reset = useRefineStore((s) => s.reset);
  const setStep = useRefineStore((s) => s.setStep);
  const baseUrl = useAppStore((s) => s.credentials.baseUrl.replace(/\/+$/, ""));

  const epics = results.filter((r) => r.kind === "epic");
  const stories = results.filter((r) => r.kind === "story");
  const succeeded = results.filter((r) => r.status === "success").length;
  const failed = results.filter((r) => r.status === "error").length;
  const skipped = results.filter((r) => r.status === "skipped").length;
  const pending = results.filter((r) => r.status === "pending").length;
  const creating = results.filter((r) => r.status === "creating").length;

  const toCreate = results.filter((r) => r.status !== "skipped").length;
  const completed = succeeded + failed;
  const pct = toCreate === 0 ? 100 : Math.round((completed / toCreate) * 100);
  const activeItem = results.find((r) => r.status === "creating");

  return (
    <div className="space-y-4">
      {(pushing || finishedAt) && toCreate > 0 && (
        <ProgressPanel
          pushing={pushing}
          completed={completed}
          toCreate={toCreate}
          pct={pct}
          startedAt={startedAt}
          finishedAt={finishedAt}
          activeSummary={activeItem?.summary}
        />
      )}

      {!pushing && finishedAt && (
        <CompletionCard
          succeeded={succeeded}
          failed={failed}
          skipped={skipped}
          startedAt={startedAt}
          finishedAt={finishedAt}
        />
      )}

      <Card className="fade-in">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">
                {pushing ? "Pushing to Jira…" : "Results"}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
                {pushing
                  ? "Issues stream in as Jira accepts them."
                  : "Per-issue status from Jira."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              {succeeded > 0 && (
                <Badge tone="success">{succeeded} succeeded</Badge>
              )}
              {failed > 0 && <Badge tone="danger">{failed} failed</Badge>}
              {skipped > 0 && (
                <Badge tone="warning">{skipped} attached</Badge>
              )}
              {pending + creating > 0 && (
                <Badge tone="neutral">{pending + creating} pending</Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardBody className="space-y-3">
          {epics.map((epic) => {
            const epicStories = stories.filter(
              (s) => s.parentLocalId === epic.localId,
            );
            return (
              <div
                key={epic.localId}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)]"
              >
                <ResultRow item={epic} baseUrl={baseUrl} kind="epic" />
                {epicStories.length > 0 && (
                  <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)]">
                    {epicStories.map((story) => (
                      <ResultRow
                        key={story.localId}
                        item={story}
                        baseUrl={baseUrl}
                        kind="story"
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </CardBody>

        <CardFooter>
          {!pushing && (
            <>
              <Button
                variant="ghost"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={reset}
              >
                Start over
              </Button>
              {failed > 0 && (
                <Button variant="secondary" onClick={() => setStep("confirm")}>
                  Back to confirm
                </Button>
              )}
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

function ResultRow({
  item,
  baseUrl,
  kind,
}: {
  item: PushResultItem;
  baseUrl: string;
  kind: "epic" | "story";
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 transition-colors">
      <StatusIcon status={item.status} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Badge tone={kind === "epic" ? "accent" : "neutral"}>
            {kind === "epic" ? "EPIC" : "STORY"}
          </Badge>
          <span className="truncate text-sm font-medium">{item.summary}</span>
        </div>
        {item.error && (
          <div
            className="mt-1 text-xs text-[var(--color-danger)] truncate"
            title={item.error}
          >
            {item.error}
          </div>
        )}
        {!item.error && item.reason && (
          <div
            className="mt-1 text-xs text-[var(--color-fg-subtle)] truncate"
            title={item.reason}
          >
            {item.reason}
          </div>
        )}
      </div>
      {item.jiraKey && baseUrl && (
        <a
          href={`${baseUrl}/browse/${item.jiraKey}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-[var(--color-accent-strong)] hover:underline"
        >
          {item.jiraKey}
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: PushStatus }) {
  if (status === "success")
    return <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />;
  if (status === "error")
    return <XCircle className="h-4 w-4 text-[var(--color-danger)]" />;
  if (status === "creating")
    return (
      <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent-strong)]" />
    );
  if (status === "skipped")
    return <MinusCircle className="h-4 w-4 text-[var(--color-warning)]" />;
  return <Circle className="h-4 w-4 text-[var(--color-fg-subtle)]" />;
}

function ProgressPanel({
  pushing,
  completed,
  toCreate,
  pct,
  startedAt,
  finishedAt,
  activeSummary,
}: {
  pushing: boolean;
  completed: number;
  toCreate: number;
  pct: number;
  startedAt: number | null;
  finishedAt: number | null;
  activeSummary?: string;
}) {
  const elapsed = useElapsed(startedAt, finishedAt);
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 fade-in">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          {pushing ? (
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent-strong)]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />
          )}
          <span className="text-sm font-medium">
            {pushing
              ? `Creating ${Math.min(completed + 1, toCreate)} of ${toCreate}`
              : `Finished ${completed} of ${toCreate}`}
          </span>
          {pushing && activeSummary && (
            <span className="hidden sm:inline truncate text-xs text-[var(--color-fg-subtle)] max-w-xs">
              · {activeSummary}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--color-fg-muted)] tabular-nums">
          <span>{formatElapsed(elapsed)}</span>
          <span className="font-semibold text-[var(--color-fg)]">{pct}%</span>
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)]">
        <div
          className="relative h-full rounded-full bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-strong)] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        >
          {pushing && <div className="absolute inset-0 shimmer rounded-full" />}
        </div>
      </div>
    </div>
  );
}

function CompletionCard({
  succeeded,
  failed,
  skipped,
  startedAt,
  finishedAt,
}: {
  succeeded: number;
  failed: number;
  skipped: number;
  startedAt: number | null;
  finishedAt: number | null;
}) {
  const duration =
    startedAt && finishedAt ? Math.max(0, finishedAt - startedAt) : 0;
  const allGood = failed === 0;
  const parts: string[] = [];
  if (succeeded > 0) parts.push(`${succeeded} created`);
  if (failed > 0) parts.push(`${failed} failed`);
  if (skipped > 0) parts.push(`${skipped} attached to existing`);
  const summary = parts.length ? parts.join(" · ") : "Nothing to do.";
  return (
    <div
      className={
        "rounded-xl border p-5 pop-in flex items-start gap-4 " +
        (allGood
          ? "border-[color-mix(in_oklch,var(--color-success)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-success)_8%,var(--color-surface))]"
          : "border-[color-mix(in_oklch,var(--color-warning)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-warning)_8%,var(--color-surface))]")
      }
    >
      <div
        className={
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full " +
          (allGood
            ? "bg-[color-mix(in_oklch,var(--color-success)_20%,transparent)] text-[var(--color-success)]"
            : "bg-[color-mix(in_oklch,var(--color-warning)_20%,transparent)] text-[var(--color-warning)]")
        }
      >
        {allGood ? (
          <PartyPopper className="h-5 w-5" />
        ) : (
          <AlertTriangle className="h-5 w-5" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="text-base font-semibold">
            {allGood ? "All done!" : "Done with errors"}
          </h3>
          <span className="text-xs text-[var(--color-fg-muted)] tabular-nums">
            {formatElapsed(duration)}
          </span>
        </div>
        <p className="mt-0.5 text-sm text-[var(--color-fg-muted)]">{summary}</p>
      </div>
    </div>
  );
}

function useElapsed(startedAt: number | null, endedAt: number | null) {
  const [tickNow, setTickNow] = useState<number | null>(null);
  useEffect(() => {
    if (!startedAt || endedAt) return;
    const id = window.setInterval(() => setTickNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt, endedAt]);
  if (!startedAt) return 0;
  const end = endedAt ?? tickNow ?? startedAt;
  return Math.max(0, end - startedAt);
}

function formatElapsed(ms: number): string {
  if (ms < 1000) return "0s";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${String(r).padStart(2, "0")}s`;
}
