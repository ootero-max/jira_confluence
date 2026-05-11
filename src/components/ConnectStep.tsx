"use client";

import { useState } from "react";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { useAppStore } from "@/store/useAppStore";
import {
  AtlassianCredFields,
  useAtlassianCredsReady,
} from "@/components/AtlassianCredFields";

export function ConnectStep() {
  const credentials = useAppStore((s) => s.credentials);
  const projects = useAppStore((s) => s.projects);
  const setProjects = useAppStore((s) => s.setProjects);
  const selectedKey = useAppStore((s) => s.selectedProjectKey);
  const setSelectedKey = useAppStore((s) => s.setSelectedProjectKey);
  const setStep = useAppStore((s) => s.setStep);

  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tested, setTested] = useState(false);

  const ready = useAtlassianCredsReady();

  async function loadProjects() {
    setError(null);
    setTesting(true);
    setTested(false);
    try {
      const res = await fetch("/api/jira/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentials }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "Failed to load projects");
      }
      setProjects(data.projects ?? []);
      setTested(true);
      if (data.projects?.length === 1) {
        setSelectedKey(data.projects[0].key);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load projects");
    } finally {
      setTesting(false);
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Connect to Jira</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Credentials are kept in memory for this session only — never persisted, never sent anywhere except your Jira instance.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <AtlassianCredFields />

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={loadProjects}
            disabled={!ready || testing}
            leftIcon={testing ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
          >
            {testing ? "Connecting…" : tested ? "Refresh projects" : "Test connection & load projects"}
          </Button>
          {tested && !error && (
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
          <Field label="Project" required hint="Epics and stories will be created in this project.">
            <Select
              value={selectedKey ?? ""}
              onChange={(e) => setSelectedKey(e.target.value || null)}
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
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("review")}>
          Back
        </Button>
        <Button
          variant="primary"
          onClick={() => setStep("confirm")}
          disabled={!selectedKey}
        >
          Continue to confirm
        </Button>
      </CardFooter>
    </Card>
  );
}
