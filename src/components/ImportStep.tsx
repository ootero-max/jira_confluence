"use client";

import { useRef, useState } from "react";
import { Upload, FileText, Sparkles, AlertCircle } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
import { parseCsv, EXAMPLE_CSV } from "@/lib/parse";

type Mode = "paste" | "upload";

export function ImportStep() {
  const setParsed = useAppStore((s) => s.setParsed);
  const setStep = useAppStore((s) => s.setStep);
  const fileRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>("paste");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File) {
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result ?? ""));
    };
    reader.onerror = () => setError("Failed to read file");
    reader.readAsText(file);
  }

  function loadExample() {
    setMode("paste");
    setText(EXAMPLE_CSV);
    setFileName(null);
    setError(null);
  }

  function continueToReview() {
    setError(null);
    if (!text.trim()) {
      setError("Provide CSV data first.");
      return;
    }
    const result = parseCsv(text);
    const blocking = result.issues.filter((i) => i.severity === "error");
    if (blocking.length && result.epics.length === 0) {
      setError(blocking[0].message);
      setParsed([], result.issues);
      return;
    }
    setParsed(result.epics, result.issues);
    setStep("review");
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Import backlog</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Paste or upload a CSV (Jira-export or flat) or a free-form text outline (
          <span className="text-[var(--color-fg)]">EPIC X — Name</span>
          {" / "}
          <span className="text-[var(--color-fg)]">Ticket X.1 — Name</span>
          ) with sections like <em>Epic Goal</em>, <em>Business Value</em>, <em>User Story</em>,{" "}
          <em>Requirements</em>, <em>Acceptance Criteria</em>. The format is auto-detected.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-1">
          <ModeTab active={mode === "paste"} onClick={() => setMode("paste")} icon={<FileText className="h-4 w-4" />}>
            Paste
          </ModeTab>
          <ModeTab active={mode === "upload"} onClick={() => setMode("upload")} icon={<Upload className="h-4 w-4" />}>
            Upload
          </ModeTab>
        </div>

        {mode === "paste" ? (
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your CSV here…"
            rows={12}
            spellCheck={false}
            className="font-mono text-xs"
          />
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer rounded-lg border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface-2)] py-12 text-center transition-colors hover:border-[var(--color-accent)] hover:bg-[color-mix(in_oklch,var(--color-accent)_5%,var(--color-surface-2))]"
          >
            <Upload className="mx-auto mb-3 h-8 w-8 text-[var(--color-fg-muted)]" />
            <p className="text-sm text-[var(--color-fg)]">
              {fileName ? <span className="font-medium">{fileName}</span> : "Drop a file here, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-[var(--color-fg-subtle)]">
              {fileName ? `${text.length.toLocaleString()} chars loaded` : ".csv / .txt / .md"}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,.txt,text/plain,.md,.markdown,text/markdown"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-[var(--color-fg-subtle)]">
          <span>
            {text ? (
              <Badge tone="neutral">
                {text.split("\n").filter((l) => l.trim()).length} rows
              </Badge>
            ) : (
              "No data yet"
            )}
          </span>
          <button
            onClick={loadExample}
            className="inline-flex items-center gap-1.5 text-[var(--color-fg-muted)] hover:text-[var(--color-fg)] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load example data
          </button>
        </div>
      </CardBody>

      <CardFooter>
        <Button variant="primary" onClick={continueToReview} disabled={!text.trim()}>
          Continue to review
        </Button>
      </CardFooter>
    </Card>
  );
}

function ModeTab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors " +
        (active
          ? "bg-[var(--color-bg)] text-[var(--color-fg)] shadow-sm"
          : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]")
      }
    >
      {icon}
      {children}
    </button>
  );
}
