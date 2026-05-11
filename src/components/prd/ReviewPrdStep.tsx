"use client";

import { ChevronDown, ChevronRight, FilePlus, FileEdit, Trash2 } from "lucide-react";
import { useState } from "react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { usePrdStore } from "@/store/usePrdStore";

export function ReviewPrdStep() {
  const pages = usePrdStore((s) => s.pages);
  const updatePage = usePrdStore((s) => s.updatePage);
  const removePage = usePrdStore((s) => s.removePage);
  const setStep = usePrdStore((s) => s.setStep);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const invalid = pages.some(
    (p) =>
      !p.title.trim() ||
      (p.targetPageId !== undefined && !p.targetPageId.trim()),
  );

  const updateCount = pages.filter((p) => !!p.targetPageId).length;
  const createCount = pages.length - updateCount;

  return (
    <Card className="fade-in">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Review PRDs</h2>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              Edit each PRD&apos;s title and body. Choose whether to create a new page or update an existing one. Body is Markdown — converted to Confluence storage format on push.
            </p>
          </div>
          <div className="flex gap-2">
            {createCount > 0 && <Badge tone="accent">{createCount} to create</Badge>}
            {updateCount > 0 && <Badge tone="neutral">{updateCount} to update</Badge>}
          </div>
        </div>
      </CardHeader>

      <CardBody className="space-y-3">
        {pages.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--color-fg-subtle)]">
            No PRDs generated. Go back and generate.
          </div>
        ) : (
          pages.map((page, i) => {
            const isCollapsed = collapsed[page.id];
            const mode: "create" | "update" =
              page.targetPageId !== undefined ? "update" : "create";
            return (
              <div
                key={page.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)]"
              >
                <div className="flex items-start gap-3 p-3">
                  <button
                    onClick={() =>
                      setCollapsed((c) => ({ ...c, [page.id]: !c[page.id] }))
                    }
                    className="mt-2 text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                    aria-label={isCollapsed ? "Expand" : "Collapse"}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral" className="font-mono text-[10px]">
                        #{i + 1}
                      </Badge>
                      <Input
                        value={page.title}
                        onChange={(e) =>
                          updatePage(page.id, { title: e.target.value })
                        }
                        placeholder="Page title"
                        className="font-medium"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ModeToggle
                        mode={mode}
                        onCreate={() =>
                          updatePage(page.id, { targetPageId: undefined })
                        }
                        onUpdate={() =>
                          updatePage(page.id, {
                            targetPageId: page.targetPageId ?? "",
                          })
                        }
                      />
                      {mode === "update" && (
                        <Input
                          value={page.targetPageId ?? ""}
                          onChange={(e) =>
                            updatePage(page.id, {
                              targetPageId: e.target.value,
                            })
                          }
                          placeholder="Existing page ID (e.g. 123456789)"
                          inputMode="numeric"
                          className="w-56 font-mono text-xs"
                        />
                      )}
                      <span className="text-xs text-[var(--color-fg-subtle)]">
                        {mode === "update"
                          ? "Replaces title + body of that page."
                          : "Creates under the parent you pick next."}
                      </span>
                    </div>

                    {!isCollapsed && (
                      <Textarea
                        value={page.body}
                        onChange={(e) =>
                          updatePage(page.id, { body: e.target.value })
                        }
                        placeholder="Markdown body…"
                        rows={Math.min(
                          24,
                          Math.max(8, page.body.split("\n").length + 1),
                        )}
                        spellCheck={false}
                        className="font-mono text-xs"
                      />
                    )}
                    {isCollapsed && (
                      <div className="text-xs text-[var(--color-fg-subtle)]">
                        {page.body.length.toLocaleString()} chars ·{" "}
                        {page.body.split("\n").length} lines
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => removePage(page.id)}
                    className="text-[var(--color-fg-subtle)] hover:text-[var(--color-danger)] transition-colors"
                    title="Remove PRD"
                    aria-label="Remove PRD"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("generate")}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={() => setStep("connect")}
          disabled={pages.length === 0 || invalid}
        >
          Continue to Confluence
        </Button>
      </CardFooter>
    </Card>
  );
}

function ModeToggle({
  mode,
  onCreate,
  onUpdate,
}: {
  mode: "create" | "update";
  onCreate: () => void;
  onUpdate: () => void;
}) {
  return (
    <div className="inline-flex rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-0.5">
      <button
        type="button"
        onClick={onCreate}
        className={
          "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors " +
          (mode === "create"
            ? "bg-[var(--color-surface-2)] text-[var(--color-fg)] shadow-sm"
            : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]")
        }
      >
        <FilePlus className="h-3.5 w-3.5" />
        Create new
      </button>
      <button
        type="button"
        onClick={onUpdate}
        className={
          "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors " +
          (mode === "update"
            ? "bg-[var(--color-surface-2)] text-[var(--color-fg)] shadow-sm"
            : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]")
        }
      >
        <FileEdit className="h-3.5 w-3.5" />
        Update existing
      </button>
    </div>
  );
}
