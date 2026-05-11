"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FolderTree,
  Layers,
  Loader2,
} from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { useAppStore } from "@/store/useAppStore";
import { useRefineStore, type EpicLinkage } from "@/store/useRefineStore";
import {
  AtlassianCredFields,
  useAtlassianCredsReady,
} from "@/components/AtlassianCredFields";

export function ConnectRefineStep() {
  // Reuse Atlassian creds from the shared app store.
  const credentials = useAppStore((s) => s.credentials);

  const projects = useRefineStore((s) => s.projects);
  const setProjects = useRefineStore((s) => s.setProjects);
  const selectedProjectKey = useRefineStore((s) => s.selectedProjectKey);
  const setSelectedProjectKey = useRefineStore((s) => s.setSelectedProjectKey);
  const epicLinkage = useRefineStore((s) => s.epicLinkage);
  const setEpicLinkage = useRefineStore((s) => s.setEpicLinkage);
  const existingEpics = useRefineStore((s) => s.existingEpics);
  const setExistingEpics = useRefineStore((s) => s.setExistingEpics);
  const existingEpicsLoaded = useRefineStore((s) => s.existingEpicsLoaded);
  const setExistingEpicsLoaded = useRefineStore(
    (s) => s.setExistingEpicsLoaded,
  );
  const selectedExistingEpicKey = useRefineStore(
    (s) => s.selectedExistingEpicKey,
  );
  const setSelectedExistingEpicKey = useRefineStore(
    (s) => s.setSelectedExistingEpicKey,
  );
  const setStep = useRefineStore((s) => s.setStep);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingEpics, setLoadingEpics] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const credsReady = useAtlassianCredsReady();
  const canContinue =
    !!selectedProjectKey &&
    (epicLinkage === "ai-organize"
      ? true
      : !!selectedExistingEpicKey);

  async function loadProjects() {
    setError(null);
    setLoadingProjects(true);
    try {
      const res = await fetch("/api/jira/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentials }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to load projects");
      setProjects(data.projects ?? []);
      if (data.projects?.length === 1)
        setSelectedProjectKey(data.projects[0].key);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load projects");
    } finally {
      setLoadingProjects(false);
    }
  }

  async function loadExistingEpics(projectKey: string) {
    setError(null);
    setLoadingEpics(true);
    try {
      const res = await fetch("/api/jira/epics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentials, projectKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to load epics");
      setExistingEpics(data.epics ?? []);
      setExistingEpicsLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load epics");
    } finally {
      setLoadingEpics(false);
    }
  }

  function pickLinkage(mode: EpicLinkage) {
    setEpicLinkage(mode);
    if (
      mode === "existing-epic" &&
      !existingEpicsLoaded &&
      selectedProjectKey
    ) {
      loadExistingEpics(selectedProjectKey);
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Connect to Jira</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Pick the project and decide where the refined stories should live.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <AtlassianCredFields />

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={loadProjects}
            disabled={!credsReady || loadingProjects}
            leftIcon={
              loadingProjects ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : undefined
            }
          >
            {loadingProjects
              ? "Connecting…"
              : projects.length > 0
                ? "Refresh projects"
                : "Test connection & load projects"}
          </Button>
          {projects.length > 0 && !error && (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />
              {projects.length} projects available
            </span>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {projects.length > 0 && (
          <Field
            label="Project"
            required
            hint="Stories will be created in this project."
          >
            <Select
              value={selectedProjectKey ?? ""}
              onChange={(e) =>
                setSelectedProjectKey(e.target.value || null)
              }
            >
              <option value="">Select a project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.key}>
                  [{p.key}] {p.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {selectedProjectKey && (
          <div className="space-y-3">
            <div className="text-sm font-medium">Where should stories land?</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <LinkageCard
                active={epicLinkage === "ai-organize"}
                onClick={() => pickLinkage("ai-organize")}
                icon={<Layers className="h-4 w-4" />}
                title="Use AI's epics"
                desc="Create the AI-organized epics + their stories"
              />
              <LinkageCard
                active={epicLinkage === "existing-epic"}
                onClick={() => pickLinkage("existing-epic")}
                icon={<FolderTree className="h-4 w-4" />}
                title="Attach to existing Epic"
                desc="All stories become children of one Epic in the project"
              />
            </div>

            {epicLinkage === "existing-epic" && (
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 space-y-3 fade-in">
                <div className="flex items-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => loadExistingEpics(selectedProjectKey)}
                    disabled={loadingEpics}
                    leftIcon={
                      loadingEpics ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : undefined
                    }
                  >
                    {loadingEpics
                      ? "Loading epics…"
                      : existingEpicsLoaded
                        ? "Refresh epics"
                        : "Load epics in this project"}
                  </Button>
                  {existingEpicsLoaded && (
                    <span className="text-xs text-[var(--color-fg-muted)]">
                      {existingEpics.length} found
                    </span>
                  )}
                </div>
                {existingEpicsLoaded && existingEpics.length === 0 && (
                  <div className="text-xs text-[var(--color-fg-muted)]">
                    No epics found in this project. Create one in Jira first, or switch to &quot;Use AI&apos;s epics&quot;.
                  </div>
                )}
                {existingEpics.length > 0 && (
                  <Field label="Parent epic" required>
                    <Select
                      value={selectedExistingEpicKey ?? ""}
                      onChange={(e) =>
                        setSelectedExistingEpicKey(e.target.value || null)
                      }
                    >
                      <option value="">Select an epic…</option>
                      {existingEpics.map((ep) => (
                        <option key={ep.key} value={ep.key}>
                          [{ep.key}] {ep.summary}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </div>
            )}
          </div>
        )}
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("review")}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={() => setStep("confirm")}
          disabled={!canContinue}
        >
          Continue to confirm
        </Button>
      </CardFooter>
    </Card>
  );
}

function LinkageCard({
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
