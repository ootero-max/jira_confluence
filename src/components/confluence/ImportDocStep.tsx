"use client";

import { useRef, useState } from "react";
import { Upload, FileText, AlertCircle } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useConfluenceStore } from "@/store/useConfluenceStore";

type Mode = "paste" | "upload";

export function ImportDocStep() {
  const document = useConfluenceStore((s) => s.document);
  const setDocument = useConfluenceStore((s) => s.setDocument);
  const setStep = useConfluenceStore((s) => s.setStep);

  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("paste");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File) {
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setDocument(String(reader.result ?? ""));
    reader.onerror = () => setError("Failed to read file");
    reader.readAsText(file);
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Provide your document</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Paste or upload a Markdown / plain-text requirement document. We&apos;ll split it into Confluence pages in the next step.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-1">
          <ModeTab active={mode === "paste"} onClick={() => setMode("paste")} icon={<FileText className="h-4 w-4" />}>Paste</ModeTab>
          <ModeTab active={mode === "upload"} onClick={() => setMode("upload")} icon={<Upload className="h-4 w-4" />}>Upload</ModeTab>
        </div>

        {mode === "paste" ? (
          <Textarea
            value={document}
            onChange={(e) => setDocument(e.target.value)}
            placeholder="# Project Title&#10;&#10;## Section 1&#10;...&#10;&#10;## Section 2&#10;..."
            rows={16}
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
              {fileName ? <span className="font-medium">{fileName}</span> : "Drop a .md or .txt file, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-[var(--color-fg-subtle)]">
              {fileName ? `${document.length.toLocaleString()} chars loaded` : ".md / .txt"}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,.txt,text/plain,text/markdown"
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

        <div className="text-xs text-[var(--color-fg-subtle)]">
          {document ? (
            <Badge tone="neutral">{document.length.toLocaleString()} chars · {document.split("\n").length} lines</Badge>
          ) : (
            "No document yet"
          )}
        </div>
      </CardBody>

      <CardFooter>
        <Button variant="primary" disabled={!document.trim()} onClick={() => setStep("split")}>
          Continue to split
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
