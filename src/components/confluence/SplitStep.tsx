"use client";

import { useState } from "react";
import {
  Sparkles,
  Heading1,
  Heading2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  AlertCircle,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useConfluenceStore } from "@/store/useConfluenceStore";
import { useServerEnv } from "@/store/useServerEnv";
import { splitByHeading } from "@/lib/splitDoc";
import type { DocPage, SplitMode } from "@/lib/types";

export function SplitStep() {
  const document = useConfluenceStore((s) => s.document);
  const splitMode = useConfluenceStore((s) => s.splitMode);
  const setSplitMode = useConfluenceStore((s) => s.setSplitMode);
  const prompt = useConfluenceStore((s) => s.prompt);
  const setPrompt = useConfluenceStore((s) => s.setPrompt);
  const openaiKey = useConfluenceStore((s) => s.openaiKey);
  const setOpenaiKey = useConfluenceStore((s) => s.setOpenaiKey);
  const splitting = useConfluenceStore((s) => s.splitting);
  const setSplitting = useConfluenceStore((s) => s.setSplitting);
  const splitError = useConfluenceStore((s) => s.splitError);
  const setSplitError = useConfluenceStore((s) => s.setSplitError);
  const pages = useConfluenceStore((s) => s.pages);
  const setPages = useConfluenceStore((s) => s.setPages);
  const setStep = useConfluenceStore((s) => s.setStep);
  const envOpenAiKey = useServerEnv((s) => s.openaiKey);

  const [showKey, setShowKey] = useState(false);

  async function runSplit() {
    setSplitError(null);
    if (splitMode === "ai") {
      if (!envOpenAiKey && !openaiKey.trim()) {
        setSplitError("OpenAI API key is required for AI split.");
        return;
      }
      setSplitting(true);
      try {
        const res = await fetch("/api/ai/split", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            apiKey: openaiKey,
            document,
            prompt,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error ?? "AI split failed");
        }
        const aiPages: { title: string; content: string }[] = data.pages ?? [];
        const docPages: DocPage[] = aiPages.map((p, i) => ({
          id: `ai-${Date.now().toString(36)}-${i}`,
          title: p.title,
          body: p.content,
        }));
        setPages(docPages);
      } catch (e) {
        setSplitError(e instanceof Error ? e.message : "AI split failed");
        return;
      } finally {
        setSplitting(false);
      }
    } else {
      const level = splitMode === "headings-h1" ? 1 : 2;
      const docPages = splitByHeading(document, level);
      setPages(docPages);
    }
  }

  async function splitAndContinue() {
    await runSplit();
    if (!useConfluenceStore.getState().splitError) {
      setStep("review");
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Split into pages</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Pick how to split the document. Heuristic modes are instant; AI mode lets you give a prompt.
        </p>
      </CardHeader>

      <CardBody className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <ModeCard
            active={splitMode === "headings-h1"}
            onClick={() => setSplitMode("headings-h1")}
            icon={<Heading1 className="h-4 w-4" />}
            title="By H1"
            desc="One page per # heading"
          />
          <ModeCard
            active={splitMode === "headings-h2"}
            onClick={() => setSplitMode("headings-h2")}
            icon={<Heading2 className="h-4 w-4" />}
            title="By H2"
            desc="One page per ## heading"
          />
          <ModeCard
            active={splitMode === "ai"}
            onClick={() => setSplitMode("ai")}
            icon={<Sparkles className="h-4 w-4" />}
            title="AI split"
            desc="Use a prompt + OpenAI"
          />
        </div>

        {splitMode === "ai" && (
          <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 fade-in">
            <Field
              label="Prompt"
              hint="Describe how the document should be split. Be specific about page boundaries and titles."
            >
              <Textarea
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Example: Split this PRD into one Confluence page per epic. Use the epic name as the page title. Keep all stories under their epic. Skip the introduction."
              />
            </Field>
            {envOpenAiKey ? (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-fg-muted)]">
                <Lock className="h-4 w-4 shrink-0 text-[var(--color-fg-subtle)]" />
                <span>Using OpenAI API key configured on the server.</span>
              </div>
            ) : (
              <Field
                label="OpenAI API key"
                hint="Used only for this split. Not persisted."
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
          </div>
        )}

        {splitError && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{splitError}</span>
          </div>
        )}

        {pages.length > 0 && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--color-fg-muted)]">
                Last split produced
              </span>
              <Badge tone="accent">{pages.length} pages</Badge>
            </div>
          </div>
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("import")}>Back</Button>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={runSplit}
            disabled={splitting}
            leftIcon={splitting ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
          >
            {splitting ? "Splitting…" : pages.length > 0 ? "Re-split" : "Split"}
          </Button>
          <Button
            variant="primary"
            onClick={splitAndContinue}
            disabled={splitting}
            loading={splitting}
          >
            {pages.length > 0 ? "Continue to review" : "Split & continue"}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

function ModeCard({
  active,
  onClick,
  icon,
  title,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-lg border p-3 text-left transition-all duration-150 " +
        (active
          ? "border-[var(--color-accent)] bg-[color-mix(in_oklch,var(--color-accent)_10%,var(--color-surface-2))] ring-2 ring-[color-mix(in_oklch,var(--color-accent)_25%,transparent)]"
          : "border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)]")
      }
    >
      <div
        className={
          "flex h-7 w-7 items-center justify-center rounded-md mb-2 " +
          (active
            ? "bg-[var(--color-accent)] text-white"
            : "bg-[var(--color-bg)] text-[var(--color-fg-muted)]")
        }
      >
        {icon}
      </div>
      <div className="text-sm font-medium">{title}</div>
      <div className="mt-0.5 text-xs text-[var(--color-fg-subtle)]">{desc}</div>
    </button>
  );
}

// silence unused-import warning for SplitMode type re-use
export type { SplitMode };
