"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Link2, Lock, Mail } from "lucide-react";
import { Field, Input } from "@/components/ui/Field";
import { useAppStore } from "@/store/useAppStore";
import { useServerEnv } from "@/store/useServerEnv";

// Renders only the Atlassian credential fields that are NOT supplied via
// server env vars. Reports whether all three are available (server + UI
// combined) so callers can decide when their action button is enabled.
interface Props {
  className?: string;
}

export function AtlassianCredFields({ className }: Props) {
  const credentials = useAppStore((s) => s.credentials);
  const setCredentials = useAppStore((s) => s.setCredentials);

  const envBaseUrl = useServerEnv((s) => s.atlassianBaseUrl);
  const envEmail = useServerEnv((s) => s.atlassianEmail);
  const envToken = useServerEnv((s) => s.atlassianApiToken);

  const [showToken, setShowToken] = useState(false);

  const allFromEnv = envBaseUrl && envEmail && envToken;
  const anyVisible = !envBaseUrl || !envEmail || !envToken;

  return (
    <div className={className}>
      {allFromEnv ? (
        <ServerOnlyBanner />
      ) : (
        <>
          {(envBaseUrl || envEmail || envToken) && <PartialEnvNote />}
          {anyVisible && (
            <div className="grid gap-4 sm:grid-cols-2">
              {!envBaseUrl && (
                <Field
                  label="Base URL"
                  required
                  hint="e.g. https://yourcompany.atlassian.net"
                  className="sm:col-span-2"
                >
                  <div className="relative">
                    <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-fg-subtle)]" />
                    <Input
                      type="url"
                      placeholder="https://yourcompany.atlassian.net"
                      value={credentials.baseUrl}
                      onChange={(e) => setCredentials({ baseUrl: e.target.value })}
                      className="pl-9"
                    />
                  </div>
                </Field>
              )}

              {!envEmail && (
                <Field label="Email" required>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-fg-subtle)]" />
                    <Input
                      type="email"
                      placeholder="you@company.com"
                      value={credentials.email}
                      onChange={(e) => setCredentials({ email: e.target.value })}
                      className="pl-9"
                    />
                  </div>
                </Field>
              )}

              {!envToken && (
                <Field
                  label="API Token"
                  required
                  hint="Create one at id.atlassian.com → API tokens"
                >
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-fg-subtle)]" />
                    <Input
                      type={showToken ? "text" : "password"}
                      placeholder="ATATT…"
                      value={credentials.apiToken}
                      onChange={(e) => setCredentials({ apiToken: e.target.value })}
                      className="pl-9 pr-9"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-subtle)] hover:text-[var(--color-fg)]"
                      aria-label={showToken ? "Hide token" : "Show token"}
                    >
                      {showToken ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </Field>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// True when every Atlassian credential the server needs is available —
// either from the server env or from the in-memory store.
export function useAtlassianCredsReady(): boolean {
  const credentials = useAppStore((s) => s.credentials);
  const envBaseUrl = useServerEnv((s) => s.atlassianBaseUrl);
  const envEmail = useServerEnv((s) => s.atlassianEmail);
  const envToken = useServerEnv((s) => s.atlassianApiToken);
  return (
    (envBaseUrl || !!credentials.baseUrl.trim()) &&
    (envEmail || !!credentials.email.trim()) &&
    (envToken || !!credentials.apiToken.trim())
  );
}

function ServerOnlyBanner() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-sm text-[var(--color-fg-muted)]">
      <Lock className="h-4 w-4 shrink-0 text-[var(--color-fg-subtle)]" />
      <span>
        Using Atlassian credentials configured on the server. Nothing to enter here.
      </span>
    </div>
  );
}

function PartialEnvNote() {
  return (
    <div className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-xs text-[var(--color-fg-muted)]">
      <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--color-fg-subtle)]" />
      <span>Some Atlassian credentials come from the server. Fill in the rest below.</span>
    </div>
  );
}
