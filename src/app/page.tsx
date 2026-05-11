"use client";

import { useEffect, useState } from "react";
import { JiraFlow } from "@/components/JiraFlow";
import { ConfluenceFlow } from "@/components/confluence/ConfluenceFlow";
import { PrdFlow } from "@/components/prd/PrdFlow";
import { RefineFlow } from "@/components/refine/RefineFlow";
import { WorkspaceTabs, type Workspace } from "@/components/WorkspaceTabs";
import { useServerEnv } from "@/store/useServerEnv";

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace>("jira");
  const loadEnv = useServerEnv((s) => s.load);
  useEffect(() => {
    loadEnv();
  }, [loadEnv]);

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-bg)]/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-strong)] shadow-[0_0_16px_color-mix(in_oklch,var(--color-accent)_40%,transparent)]" />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">Atlassian Pipeline</span>
              <span className="text-[11px] text-[var(--color-fg-subtle)] hidden sm:inline">
                Push backlogs and docs into Atlassian in seconds
              </span>
            </div>
          </div>
          <WorkspaceTabs value={workspace} onChange={setWorkspace} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        {workspace === "jira" && <JiraFlow />}
        {workspace === "confluence" && <ConfluenceFlow />}
        {workspace === "prd" && <PrdFlow />}
        {workspace === "refine" && <RefineFlow />}
      </main>

      <footer className="border-t border-[var(--color-border)]">
        <div className="mx-auto max-w-5xl px-6 py-4 text-xs text-[var(--color-fg-subtle)]">
          Credentials live only in this browser tab. Closing it forgets everything.
        </div>
      </footer>
    </div>
  );
}
