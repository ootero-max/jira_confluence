"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useAppStore } from "@/store/useAppStore";
import { usePrdStore } from "@/store/usePrdStore";
import {
  AtlassianCredFields,
  useAtlassianCredsReady,
} from "@/components/AtlassianCredFields";

export function ConnectPrdStep() {
  // Atlassian creds are shared across all workspaces.
  const credentials = useAppStore((s) => s.credentials);

  const spaces = usePrdStore((s) => s.spaces);
  const setSpaces = usePrdStore((s) => s.setSpaces);
  const spacesLoaded = usePrdStore((s) => s.spacesLoaded);
  const setSpacesLoaded = usePrdStore((s) => s.setSpacesLoaded);
  const selectedSpaceId = usePrdStore((s) => s.selectedSpaceId);
  const setSelectedSpaceId = usePrdStore((s) => s.setSelectedSpaceId);
  const parentPageId = usePrdStore((s) => s.parentPageId);
  const setParentPageId = usePrdStore((s) => s.setParentPageId);
  const pages = usePrdStore((s) => s.pages);
  const setStep = usePrdStore((s) => s.setStep);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const credsReady = useAtlassianCredsReady();

  // If every page is an update, space is irrelevant. Allow continue when:
  // - all updates: only need creds
  // - any creates: need creds + a space selected
  const allUpdates = pages.length > 0 && pages.every((p) => !!p.targetPageId);
  const needsSpace = !allUpdates;
  const ready =
    credsReady && (allUpdates || (spacesLoaded && !!selectedSpaceId));

  async function loadSpaces() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/confluence/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credentials }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to load spaces");
      setSpaces(data.spaces ?? []);
      setSpacesLoaded(true);
      if (data.spaces?.length === 1) setSelectedSpaceId(data.spaces[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load spaces");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="fade-in">
      <CardHeader>
        <h2 className="text-lg font-semibold">Connect to Confluence</h2>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Same Atlassian credentials as Jira — your API token works for both. Credentials live only in this browser tab.
        </p>
      </CardHeader>

      <CardBody className="space-y-4">
        <AtlassianCredFields />

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={loadSpaces}
            disabled={!credsReady || loading}
            leftIcon={loading ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
          >
            {loading
              ? "Connecting…"
              : spacesLoaded
                ? "Refresh spaces"
                : "Load Confluence spaces"}
          </Button>
          {spacesLoaded && !error && (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />
              {spaces.length} spaces available
            </span>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--color-danger)_30%,transparent)] bg-[color-mix(in_oklch,var(--color-danger)_8%,transparent)] px-3 py-2 text-sm text-[var(--color-danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {needsSpace && spaces.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Space" required hint="New pages will be created here.">
              <Select
                value={selectedSpaceId ?? ""}
                onChange={(e) => setSelectedSpaceId(e.target.value || null)}
              >
                <option value="">Select a space…</option>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.key}] {s.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Parent page ID"
              hint="Optional. Leave blank to create at the root of the space. Ignored for updates."
            >
              <Input
                placeholder="e.g. 123456789"
                value={parentPageId}
                onChange={(e) => setParentPageId(e.target.value)}
                inputMode="numeric"
              />
            </Field>
          </div>
        )}

        {allUpdates && (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-xs text-[var(--color-fg-muted)]">
            All PRDs are set to update existing pages. Space selection isn&apos;t needed.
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
          disabled={!ready}
        >
          Continue to confirm
        </Button>
      </CardFooter>
    </Card>
  );
}
