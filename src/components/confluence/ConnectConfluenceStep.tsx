"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useAppStore } from "@/store/useAppStore";
import { useConfluenceStore } from "@/store/useConfluenceStore";
import {
  AtlassianCredFields,
  useAtlassianCredsReady,
} from "@/components/AtlassianCredFields";

export function ConnectConfluenceStep() {
  // Reuse Atlassian creds from the shared app store
  const credentials = useAppStore((s) => s.credentials);

  const spaces = useConfluenceStore((s) => s.spaces);
  const setSpaces = useConfluenceStore((s) => s.setSpaces);
  const spacesLoaded = useConfluenceStore((s) => s.spacesLoaded);
  const setSpacesLoaded = useConfluenceStore((s) => s.setSpacesLoaded);
  const selectedSpaceId = useConfluenceStore((s) => s.selectedSpaceId);
  const setSelectedSpaceId = useConfluenceStore((s) => s.setSelectedSpaceId);
  const parentPageId = useConfluenceStore((s) => s.parentPageId);
  const setParentPageId = useConfluenceStore((s) => s.setParentPageId);
  const setStep = useConfluenceStore((s) => s.setStep);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = useAtlassianCredsReady();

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
            disabled={!ready || loading}
            leftIcon={loading ? <Loader2 className="h-4 w-4 animate-spin" /> : undefined}
          >
            {loading ? "Connecting…" : spacesLoaded ? "Refresh spaces" : "Load Confluence spaces"}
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

        {spaces.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Space" required hint="Pages will be created in this space.">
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
              hint="Optional. Leave blank to create at the root of the space."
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
      </CardBody>

      <CardFooter>
        <Button variant="ghost" onClick={() => setStep("review")}>Back</Button>
        <Button
          variant="primary"
          onClick={() => setStep("confirm")}
          disabled={!selectedSpaceId}
        >
          Continue to confirm
        </Button>
      </CardFooter>
    </Card>
  );
}
