"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { usePrdStore, type EpicGenStatus, type GenStatus } from "@/store/usePrdStore";
import { useServerEnv } from "@/store/useServerEnv";
import { readNdjson } from "@/lib/ndjson";

type GenEvent =
  | { type: "init"; total: number; epics: { epicId: string; name: string }[] }
  | { type: "status"; epicId: string; status: "generating" }
  | { type: "page"; epicId: string; title: string; content: string }
  | { type: "error"; epicId: string; error: string }
  | { type: "done" }
  | { type: "fatal"; error: string };

export function GeneratePrdStep() {
  const epics = usePrdStore((s) => s.epics);
  const openaiKey = usePrdStore((s) => s.openaiKey);
  const setOpenaiKey = usePrdStore((s) => s.setOpenaiKey);
  const extraInstructions = usePrdStore((s) => s.extraInstructions);
  const setExtraInstructions = usePrdStore((s) => s.setExtraInstructions);
  const generating = usePrdStore((s) => s.generating);
  const setGenerating = usePrdStore((s) => s.setGenerating);
  const genError = usePrdStore((s) => s.genError);
  const setGenError = usePrdStore((s) => s.setGenError);
  const genStatuses = usePrdStore((s) => s.genStatuses);
  const setGenStatuses = usePrdStore((s) => s.setGenStatuses);
  const patchGenStatus = usePrdStore((s) => s.patchGenStatus);
  const upsertPageForEpic = usePrdStore((s) => s.upsertPageForEpic);
  const pages = usePrdStore((s) => s.pages);
  const setStep = usePrdStore((s) => s.setStep);
  const envOpenAiKey = useServerEnv((s) => s.openaiKey);

  const [showKey, setShowKey] = useState(false);
  const keyReady = envOpenAiKey || !!openaiKey.trim();

  const succeeded = genStatuses.filter((s) => s.status === "success").length;
  const failed = genStatuses.filter((s) => s.status === "error").length;
  const completed = succeeded + failed;
  const total = genStatuses.length || epics.length;
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  const canContinue = !generating && pages.length > 0;

  async function generate() {
    setGenError(null);
    if (!keyReady) {
      setGenError("OpenAI API key is required.");
      return;
    }
    if (epics.length === 0) {
      setGenError("No epics to generate.");
      return;
    }

    const initial: EpicGenStatus[] = epics.map((e) => ({
      epicId: e.id,
      name: e.name,
      status: "pending" as GenStatus,
    }));
    setGenStatuses(initial);
    setGenerating(true);

    try {
      const res = await fetch("/api/ai/prd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: openaiKey,
          extraInstructions,
          epics,
        }),
      });

      if (!res.ok || !res.body) {
        let msg = `Generation failed (${res.status})`;
        try {
          const err = await res.json();
          if (err?.error) msg = err.error;
        } catch {
          /* ignore */
        }
        setGenError(msg);
        return;
      }

      for await (const ev of readNdjson<GenEvent>(res.body)) {
        switch (ev.type) {
          case "init":
            break;
          case "status":
            patchGenStatus(ev.epicId, { status: "generating" });
            break;
          case "page":
            upsertPageForEpic(ev.epicId, ev.title, ev.content);
            patchGenStatus(ev.epicId, { status: "success", error: undefined });
            break;
          case "error":
            patchGenStatus(ev.epicId, { status: "error", error: ev.error });
            break;
          case "done":
            break;
          case "fatal":
            setGenError(ev.error);
            break;
        }
      }
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function generateAndContinue() {
    await generate();
    if (!usePrdStore.getState().genError && usePrdStore.getState().pages.length > 0) {
      setStep("review");
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Generate PRDs</h2>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              One PRD per epic. AI titles each page and fills the built-in PRD template (Overview, Problem, Goals, Users, Stories, Requirements, AC, Metrics, Out of Scope, Risks).
            </p>
          </div>
          <Badge tone="accent">{epics.length} epics</Badge>
        </div>
      </CardHeader>

      <CardBody className="space-y-5">
        <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
          {envOpenAiKey ? (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-fg-muted)]">
              <Lock className="h-4 w-4 shrink-0 text-[var(--color-fg-subtle)]" />
              <span>Using OpenAI API key configured on the server.</span>
            </div>
          ) : (
            <Field
              label="OpenAI API key"
              required
              hint="Used only for this generation. Not persisted."
            >
              <div className="relative">
                <Input
                  type={showKey ? "text" : "password"}
                  placeholder="sk-…"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  autoComplete="off"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-subtle)] hover:text-[var(--color-fg)]"
                  aria-label={showKey ? "Hide key" : "Show key"}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          )}
          <Field
            label="Extra instructions (optional)"
            hint="Steer tone, sections to emphasize, or anything to include for every PRD."
          >
            <Textarea
              rows={3}
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              placeholder="Example: Use a formal tone. Include a 'Dependencies' section between Requirements and Acceptance Criteria."
            />
          </Field>
        </div>

        {genError && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{genError}</span>
          </div>
        )}

        {(generating || genStatuses.length > 0) && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {generating
                  ? `Generating ${Math.min(completed + 1, total)} of ${total}…`
                  : `${completed} of ${total} done`}
              </span>
              <span className="text-xs tabular-nums text-[var(--color-fg-muted)]">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg)] border border-[var(--color-border)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-accent-strong)] transition-[width] duration-500 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="space-y-1.5 max-h-72 overflow-auto pr-1">
              {genStatuses.map((s) => (
                <StatusRow key={s.epicId} item={s} />
              ))}
            </div>
          </div>
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("import")} disabled={generating}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={generate}
            disabled={generating || !keyReady || epics.length === 0}
            leftIcon={
              generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
          >
            {generating ? "Generating…" : pages.length > 0 ? "Re-generate" : "Generate"}
          </Button>
          <Button
            variant="primary"
            onClick={generateAndContinue}
            disabled={generating || !keyReady || epics.length === 0}
            loading={generating}
          >
            {canContinue ? "Continue to review" : "Generate & continue"}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

function StatusRow({ item }: { item: EpicGenStatus }) {
  return (
    <div className="flex items-center gap-2.5 rounded-md bg-[var(--color-bg)] px-3 py-2 text-sm">
      <StatusIcon status={item.status} />
      <span className="truncate flex-1 min-w-0">{item.name}</span>
      {item.error && (
        <span
          className="text-xs text-[var(--color-danger)] truncate max-w-[40%]"
          title={item.error}
        >
          {item.error}
        </span>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: GenStatus }) {
  if (status === "success")
    return <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />;
  if (status === "error")
    return <XCircle className="h-4 w-4 text-[var(--color-danger)]" />;
  if (status === "generating")
    return <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent-strong)]" />;
  return <Circle className="h-4 w-4 text-[var(--color-fg-subtle)]" />;
}
