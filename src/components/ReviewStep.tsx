"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Trash2, AlertTriangle, AlertCircle } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Textarea, Select } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { useAppStore } from "@/store/useAppStore";
import { PRIORITIES, type Priority } from "@/lib/types";

export function ReviewStep() {
  const epics = useAppStore((s) => s.epics);
  const issues = useAppStore((s) => s.parseIssues);
  const updateEpic = useAppStore((s) => s.updateEpic);
  const updateStory = useAppStore((s) => s.updateStory);
  const removeStory = useAppStore((s) => s.removeStory);
  const removeEpic = useAppStore((s) => s.removeEpic);
  const setStep = useAppStore((s) => s.setStep);

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(epics.map((e) => [e.id, true])),
  );

  const totalStories = useMemo(
    () => epics.reduce((acc, e) => acc + e.stories.length, 0),
    [epics],
  );
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  function toggle(epicId: string) {
    setExpanded((e) => ({ ...e, [epicId]: !e[epicId] }));
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Review & edit</h2>
            <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
              Inline edits are saved automatically. Remove items you don&apos;t want to push.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 justify-end">
            <Badge tone="accent">{epics.length} epics</Badge>
            <Badge tone="neutral">{totalStories} stories</Badge>
            {warnings.length > 0 && (
              <Badge tone="warning">
                <AlertTriangle className="h-3 w-3" />
                {warnings.length} warnings
              </Badge>
            )}
            {errors.length > 0 && (
              <Badge tone="danger">
                <AlertCircle className="h-3 w-3" />
                {errors.length} errors
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardBody className="space-y-3">
        {epics.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--color-fg-subtle)]">
            No valid rows parsed. Go back and check your data.
          </div>
        ) : (
          epics.map((epic) => (
            <div
              key={epic.id}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)]"
            >
              <div className="flex items-start gap-3 p-4">
                <button
                  onClick={() => toggle(epic.id)}
                  className="mt-1 text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"
                  aria-label={expanded[epic.id] ? "Collapse" : "Expand"}
                >
                  {expanded[epic.id] ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>
                <div className="grid flex-1 gap-3 sm:grid-cols-[2fr_1fr]">
                  <Input
                    value={epic.name}
                    onChange={(e) => updateEpic(epic.id, { name: e.target.value })}
                    placeholder="Epic name"
                    className="font-medium"
                  />
                  <Select
                    value={epic.priority}
                    onChange={(e) =>
                      updateEpic(epic.id, { priority: e.target.value as Priority })
                    }
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                  <Textarea
                    value={epic.goal}
                    onChange={(e) => updateEpic(epic.id, { goal: e.target.value })}
                    placeholder="Epic goal"
                    rows={2}
                    className="sm:col-span-2"
                  />
                  <Textarea
                    value={epic.businessValue}
                    onChange={(e) =>
                      updateEpic(epic.id, { businessValue: e.target.value })
                    }
                    placeholder="Business value (optional)"
                    rows={2}
                    className="sm:col-span-2"
                  />
                  {epic.labels.length > 0 && (
                    <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                      {epic.labels.map((label) => (
                        <Badge key={label} tone="neutral" className="font-mono text-[10px]">
                          {label}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => removeEpic(epic.id)}
                  className="text-[var(--color-fg-subtle)] hover:text-[var(--color-danger)] transition-colors"
                  title="Remove epic and all its stories"
                  aria-label="Remove epic"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {expanded[epic.id] && (
                <div className="border-t border-[var(--color-border)] divide-y divide-[var(--color-border)]">
                  {epic.stories.length === 0 && (
                    <div className="px-4 py-6 text-center text-xs text-[var(--color-fg-subtle)]">
                      No stories.
                    </div>
                  )}
                  {epic.stories.map((story) => (
                    <div key={story.id} className="px-4 py-3 grid gap-2 sm:grid-cols-[1fr_140px_24px]">
                      <Input
                        value={story.summary}
                        onChange={(e) =>
                          updateStory(epic.id, story.id, { summary: e.target.value })
                        }
                        placeholder="Story summary"
                        className="font-medium"
                      />
                      <Select
                        value={story.priority}
                        onChange={(e) =>
                          updateStory(epic.id, story.id, {
                            priority: e.target.value as Priority,
                          })
                        }
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                      <button
                        onClick={() => removeStory(epic.id, story.id)}
                        className="self-center text-[var(--color-fg-subtle)] hover:text-[var(--color-danger)] transition-colors"
                        aria-label="Remove story"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <Textarea
                        value={story.userStory}
                        onChange={(e) =>
                          updateStory(epic.id, story.id, { userStory: e.target.value })
                        }
                        placeholder="As a... I want... so that..."
                        rows={2}
                        className="sm:col-span-3"
                      />
                      <Textarea
                        value={story.requirements}
                        onChange={(e) =>
                          updateStory(epic.id, story.id, {
                            requirements: e.target.value,
                          })
                        }
                        placeholder="Requirements (one per line, '-' bullets supported)"
                        rows={3}
                        className="sm:col-span-3"
                      />
                      <Textarea
                        value={story.acceptanceCriteria}
                        onChange={(e) =>
                          updateStory(epic.id, story.id, {
                            acceptanceCriteria: e.target.value,
                          })
                        }
                        placeholder="Given... When... Then... (or use - bullet lines)"
                        rows={3}
                        className="sm:col-span-3"
                      />
                      {story.labels.length > 0 && (
                        <div className="sm:col-span-3 flex flex-wrap gap-1.5">
                          {story.labels.map((label) => (
                            <Badge
                              key={label}
                              tone="neutral"
                              className="font-mono text-[10px]"
                            >
                              {label}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {issues.length > 0 && (
          <details className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3 text-sm">
            <summary className="cursor-pointer text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]">
              {issues.length} parse issues
            </summary>
            <ul className="mt-2 space-y-1 text-xs">
              {issues.map((i, idx) => (
                <li
                  key={idx}
                  className={
                    i.severity === "error"
                      ? "text-[var(--color-danger)]"
                      : "text-[var(--color-warning)]"
                  }
                >
                  Row {i.row} · {i.field}: {i.message}
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("import")}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={() => setStep("connect")}
          disabled={epics.length === 0 || totalStories === 0}
        >
          Continue to Jira connection
        </Button>
      </CardFooter>
    </Card>
  );
}
