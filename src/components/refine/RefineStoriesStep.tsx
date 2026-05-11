"use client";

import { useState } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useRefineStore } from "@/store/useRefineStore";
import { useServerEnv } from "@/store/useServerEnv";
import { readNdjson } from "@/lib/ndjson";
import type { Epic } from "@/lib/types";

type RefineEvent =
  | { type: "init"; model: string; mode: string }
  | { type: "status"; status: string }
  | { type: "epic"; epic: Epic }
  | { type: "done"; totals: { epics: number; stories: number } }
  | { type: "fatal"; error: string };

export function RefineStoriesStep() {
  const inputMode = useRefineStore((s) => s.inputMode);
  const rawInput = useRefineStore((s) => s.rawInput);
  const openaiKey = useRefineStore((s) => s.openaiKey);
  const setOpenaiKey = useRefineStore((s) => s.setOpenaiKey);
  const extraInstructions = useRefineStore((s) => s.extraInstructions);
  const setExtraInstructions = useRefineStore((s) => s.setExtraInstructions);
  const refining = useRefineStore((s) => s.refining);
  const setRefining = useRefineStore((s) => s.setRefining);
  const refineError = useRefineStore((s) => s.refineError);
  const setRefineError = useRefineStore((s) => s.setRefineError);
  const epics = useRefineStore((s) => s.epics);
  const setEpics = useRefineStore((s) => s.setEpics);
  const addEpic = useRefineStore((s) => s.addEpic);
  const setStep = useRefineStore((s) => s.setStep);
  const envOpenAiKey = useServerEnv((s) => s.openaiKey);

  const [showKey, setShowKey] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);

  const keyReady = envOpenAiKey || !!openaiKey.trim();
  const totalStories = epics.reduce((n, e) => n + e.stories.length, 0);

  async function refine() {
    setRefineError(null);
    if (!keyReady) {
      setRefineError("OpenAI API key is required.");
      return;
    }
    if (!rawInput.trim()) {
      setRefineError("Nothing to refine. Go back and add input.");
      return;
    }
    setRefining(true);
    setEpics([]);
    setStatusText("Sending to model…");

    try {
      const res = await fetch("/api/ai/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: openaiKey,
          mode: inputMode,
          input: rawInput,
          extraInstructions,
        }),
      });

      if (!res.ok || !res.body) {
        let msg = `Refine failed (${res.status})`;
        try {
          const err = await res.json();
          if (err?.error) msg = err.error;
        } catch {
          /* ignore */
        }
        setRefineError(msg);
        return;
      }

      for await (const ev of readNdjson<RefineEvent>(res.body)) {
        switch (ev.type) {
          case "init":
            break;
          case "status":
            setStatusText(
              ev.status === "calling-model"
                ? "Generating refined backlog…"
                : ev.status === "parsing"
                  ? "Parsing AI response…"
                  : ev.status,
            );
            break;
          case "epic":
            addEpic(ev.epic);
            break;
          case "done":
            setStatusText(
              `Refined into ${ev.totals.epics} epic${ev.totals.epics === 1 ? "" : "s"} · ${ev.totals.stories} stor${ev.totals.stories === 1 ? "y" : "ies"}.`,
            );
            break;
          case "fatal":
            setRefineError(ev.error);
            break;
        }
      }
    } catch (e) {
      setRefineError(e instanceof Error ? e.message : "Refine failed");
    } finally {
      setRefining(false);
    }
  }

  async function refineAndContinue() {
    await refine();
    const state = useRefineStore.getState();
    if (!state.refineError && state.epics.length > 0) {
      setStep("review");
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Refine with AI</h2>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              {inputMode === "freeform"
                ? "AI will extract distinct stories from your notes and cluster them under epics."
                : "AI will polish each line into a well-formed story with BDD acceptance criteria."}
            </p>
          </div>
          {epics.length > 0 && (
            <div className="flex flex-col items-end gap-1">
              <Badge tone="accent">{epics.length} epics</Badge>
              <Badge tone="neutral">{totalStories} stories</Badge>
            </div>
          )}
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
              hint="Used only for this refine. Not persisted."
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
            hint="Steer tone or include something on every story (e.g., 'always include a Scenario for unauthenticated users')."
          >
            <Textarea
              rows={3}
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              placeholder="Example: Keep stories small enough to complete in 1–3 days. Tag mobile-only items with 'mobile'."
            />
          </Field>
        </div>

        {refineError && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{refineError}</span>
          </div>
        )}

        {(refining || epics.length > 0 || statusText) && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 space-y-2">
            <div className="flex items-center gap-2 text-sm">
              {refining && (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--color-accent-strong)]" />
              )}
              <span className="text-[var(--color-fg-muted)]">
                {statusText ?? "Idle"}
              </span>
            </div>
            {epics.length > 0 && (
              <div className="space-y-1 max-h-60 overflow-auto pr-1">
                {epics.map((ep) => (
                  <div
                    key={ep.id}
                    className="flex items-center gap-2 rounded-md bg-[var(--color-bg)] px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium truncate flex-1">
                      {ep.name}
                    </span>
                    <span className="text-[var(--color-fg-subtle)] tabular-nums">
                      {ep.stories.length} stor{ep.stories.length === 1 ? "y" : "ies"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("import")} disabled={refining}>
          Back
        </Button>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={refine}
            disabled={refining || !keyReady || !rawInput.trim()}
            leftIcon={
              refining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
          >
            {refining ? "Refining…" : epics.length > 0 ? "Re-refine" : "Refine"}
          </Button>
          <Button
            variant="primary"
            onClick={refineAndContinue}
            disabled={refining || !keyReady || !rawInput.trim()}
            loading={refining}
          >
            {epics.length > 0 ? "Continue to review" : "Refine & continue"}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
