"use client";

import { AlertCircle, ListTree, ScrollText } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useRefineStore, type InputMode } from "@/store/useRefineStore";

const PLACEHOLDERS: Record<InputMode, string> = {
  freeform: `Paste a brainstorm, meeting notes, or rough thoughts. For example:

We need a way for users to invite teammates by email. Also, account owners should be able to see who's on their plan and remove people. SSO would be nice eventually. Pricing page also needs annual billing.`,
  "rough-list": `One rough story per line. For example:

Invite teammates by email
View team members on the account
Remove a teammate
Switch billing to annual`,
};

export function ImportIdeasStep() {
  const inputMode = useRefineStore((s) => s.inputMode);
  const setInputMode = useRefineStore((s) => s.setInputMode);
  const rawInput = useRefineStore((s) => s.rawInput);
  const setRawInput = useRefineStore((s) => s.setRawInput);
  const setStep = useRefineStore((s) => s.setStep);

  const error = rawInput.trim().length === 0 ? null : null;

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Bring your raw ideas</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          AI will turn this into well-formed user stories with Gherkin acceptance criteria, organized into epics. You&apos;ll review everything before anything hits Jira.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <ModeCard
            active={inputMode === "freeform"}
            onClick={() => setInputMode("freeform")}
            icon={<ScrollText className="h-4 w-4" />}
            title="Free-form text"
            desc="Brainstorm, notes — AI extracts stories"
          />
          <ModeCard
            active={inputMode === "rough-list"}
            onClick={() => setInputMode("rough-list")}
            icon={<ListTree className="h-4 w-4" />}
            title="Rough story list"
            desc="One per line — AI polishes 1:1"
          />
        </div>

        <Textarea
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder={PLACEHOLDERS[inputMode]}
          rows={14}
          spellCheck={false}
          className="font-mono text-xs"
        />

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="text-xs text-[var(--color-fg-subtle)]">
          {rawInput ? (
            <Badge tone="neutral">
              {rawInput.length.toLocaleString()} chars ·{" "}
              {rawInput.split("\n").filter((l) => l.trim()).length} non-empty lines
            </Badge>
          ) : (
            "Nothing yet"
          )}
        </div>
      </CardBody>

      <CardFooter>
        <Button
          variant="primary"
          disabled={!rawInput.trim()}
          onClick={() => setStep("refine")}
        >
          Continue to refine
        </Button>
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
