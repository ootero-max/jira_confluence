"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileEdit,
  FilePlus,
  Loader2,
  PartyPopper,
  RotateCcw,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { usePrdStore } from "@/store/usePrdStore";
import type { ConfluencePushItem, PushStatus } from "@/lib/types";

export function ResultsPrdView() {
  const results = usePrdStore((s) => s.pushResults);
  const pushing = usePrdStore((s) => s.pushing);
  const startedAt = usePrdStore((s) => s.pushStartedAt);
  const finishedAt = usePrdStore((s) => s.pushFinishedAt);
  const reset = usePrdStore((s) => s.reset);
  const setStep = usePrdStore((s) => s.setStep);

  const succeeded = results.filter((r) => r.status === "success").length;
  const failed = results.filter((r) => r.status === "error").length;
  const pending = results.filter((r) => r.status === "pending").length;
  const creating = results.filter((r) => r.status === "creating").length;
  const toCreate = results.length;
  const completed = succeeded + failed;
  const pct = toCreate === 0 ? 100 : Math.round((completed / toCreate) * 100);
  const activeItem = results.find((r) => r.status === "creating");

  const succCreated = results.filter(
    (r) => r.status === "success" && r.action !== "update",
  ).length;
  const succUpdated = results.filter(
    (r) => r.status === "success" && r.action === "update",
  ).length;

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
          activeTitle={activeItem?.title}
          activeAction={activeItem?.action}
        />
      )}

      {!pushing && finishedAt && (
        <CompletionCard
          succCreated={succCreated}
          succUpdated={succUpdated}
          failed={failed}
          startedAt={startedAt}
          finishedAt={finishedAt}
        />
      )}

      <Card className="fade-in">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">
                {pushing ? "Publishing PRDs…" : "Results"}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
                {pushing
                  ? "PRDs stream in as Confluence accepts them."
                  : "Per-PRD status from Confluence."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              {succeeded > 0 && <Badge tone="success">{succeeded} succeeded</Badge>}
              {failed > 0 && <Badge tone="danger">{failed} failed</Badge>}
              {pending + creating > 0 && (
                <Badge tone="neutral">{pending + creating} pending</Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardBody className="space-y-2">
          {results.map((item) => (
            <ResultRow key={item.localId} item={item} />
          ))}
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

function ResultRow({ item }: { item: ConfluencePushItem }) {
  const isUpdate = item.action === "update";
  return (
    <div className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3">
      <StatusIcon status={item.status} />
      <ActionPill action={item.action} />
      <div className="flex-1 min-w-0">
        <span className="truncate text-sm font-medium">{item.title}</span>
        {item.error && (
          <div
            className="mt-1 text-xs text-[var(--color-danger)] truncate"
            title={item.error}
          >
            {item.error}
          </div>
        )}
        {item.status === "success" && !item.error && (
          <div className="mt-0.5 text-xs text-[var(--color-fg-subtle)]">
            {isUpdate ? "Updated" : "Created"}
          </div>
        )}
      </div>
      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-[var(--color-accent-strong)] hover:underline"
        >
          Open
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

function ActionPill({ action }: { action?: ConfluencePushItem["action"] }) {
  if (!action) return null;
  const isUpdate = action === "update";
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium " +
        (isUpdate
          ? "bg-[color-mix(in_oklch,var(--color-warning)_15%,transparent)] text-[var(--color-warning)]"
          : "bg-[color-mix(in_oklch,var(--color-accent)_15%,transparent)] text-[var(--color-accent-strong)]")
      }
    >
      {isUpdate ? <FileEdit className="h-3 w-3" /> : <FilePlus className="h-3 w-3" />}
      {isUpdate ? "UPDATE" : "CREATE"}
    </span>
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
  return <Circle className="h-4 w-4 text-[var(--color-fg-subtle)]" />;
}

function ProgressPanel({
  pushing,
  completed,
  toCreate,
  pct,
  startedAt,
  finishedAt,
  activeTitle,
  activeAction,
}: {
  pushing: boolean;
  completed: number;
  toCreate: number;
  pct: number;
  startedAt: number | null;
  finishedAt: number | null;
  activeTitle?: string;
  activeAction?: ConfluencePushItem["action"];
}) {
  const elapsed = useElapsed(startedAt, finishedAt);
  const verb = activeAction === "update" ? "Updating" : "Creating";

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
              ? `${verb} ${Math.min(completed + 1, toCreate)} of ${toCreate}`
              : `Finished ${completed} of ${toCreate}`}
          </span>
          {pushing && activeTitle && (
            <span className="hidden sm:inline truncate text-xs text-[var(--color-fg-subtle)] max-w-xs">
              · {activeTitle}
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
  succCreated,
  succUpdated,
  failed,
  startedAt,
  finishedAt,
}: {
  succCreated: number;
  succUpdated: number;
  failed: number;
  startedAt: number | null;
  finishedAt: number | null;
}) {
  const duration =
    startedAt && finishedAt ? Math.max(0, finishedAt - startedAt) : 0;
  const allGood = failed === 0;
  const parts: string[] = [];
  if (succCreated > 0) parts.push(`${succCreated} created`);
  if (succUpdated > 0) parts.push(`${succUpdated} updated`);
  if (failed > 0) parts.push(`${failed} failed`);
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
            {allGood ? "All published!" : "Done with errors"}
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
