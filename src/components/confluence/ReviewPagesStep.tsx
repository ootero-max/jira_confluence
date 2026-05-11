"use client";

import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useConfluenceStore } from "@/store/useConfluenceStore";

export function ReviewPagesStep() {
  const pages = useConfluenceStore((s) => s.pages);
  const updatePage = useConfluenceStore((s) => s.updatePage);
  const removePage = useConfluenceStore((s) => s.removePage);
  const addPage = useConfluenceStore((s) => s.addPage);
  const setStep = useConfluenceStore((s) => s.setStep);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <Card className="fade-in">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Review pages</h2>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              Edit titles and content. Body is Markdown — it will be converted to Confluence storage format on push.
            </p>
          </div>
          <Badge tone="accent">{pages.length} pages</Badge>
        </div>
      </CardHeader>

      <CardBody className="space-y-3">
        {pages.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--color-fg-subtle)]">
            No pages. Go back and split the document.
          </div>
        ) : (
          pages.map((page, i) => {
            const isCollapsed = collapsed[page.id];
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
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral" className="font-mono text-[10px]">
                        #{i + 1}
                      </Badge>
                      <Input
                        value={page.title}
                        onChange={(e) => updatePage(page.id, { title: e.target.value })}
                        placeholder="Page title"
                        className="font-medium"
                      />
                    </div>
                    {!isCollapsed && (
                      <Textarea
                        value={page.body}
                        onChange={(e) => updatePage(page.id, { body: e.target.value })}
                        placeholder="Markdown body…"
                        rows={Math.min(20, Math.max(6, page.body.split("\n").length + 1))}
                        spellCheck={false}
                        className="font-mono text-xs"
                      />
                    )}
                    {isCollapsed && (
                      <div className="text-xs text-[var(--color-fg-subtle)]">
                        {page.body.length.toLocaleString()} chars · {page.body.split("\n").length} lines
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => removePage(page.id)}
                    className="text-[var(--color-fg-subtle)] hover:text-[var(--color-danger)] transition-colors"
                    title="Remove page"
                    aria-label="Remove page"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}

        <button
          onClick={addPage}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] py-3 text-sm text-[var(--color-fg-muted)] hover:border-[var(--color-accent)] hover:text-[var(--color-fg)] transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add a page
        </button>
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("split")}>Back</Button>
        <Button
          variant="primary"
          onClick={() => setStep("connect")}
          disabled={pages.length === 0 || pages.some((p) => !p.title.trim())}
        >
          Continue to Confluence
        </Button>
      </CardFooter>
    </Card>
  );
}
