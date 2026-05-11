"use client";

import { clsx } from "clsx";
import { LayoutList, FileText, BookText, Wand2 } from "lucide-react";

export type Workspace = "jira" | "confluence" | "prd" | "refine";

interface Props {
  value: Workspace;
  onChange: (w: Workspace) => void;
}

export function WorkspaceTabs({ value, onChange }: Props) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] p-1">
      <Tab
        active={value === "jira"}
        onClick={() => onChange("jira")}
        icon={<LayoutList className="h-4 w-4" />}
      >
        Backlog → Jira
      </Tab>
      <Tab
        active={value === "confluence"}
        onClick={() => onChange("confluence")}
        icon={<FileText className="h-4 w-4" />}
      >
        Document → Confluence
      </Tab>
      <Tab
        active={value === "prd"}
        onClick={() => onChange("prd")}
        icon={<BookText className="h-4 w-4" />}
      >
        Stories → PRDs
      </Tab>
      <Tab
        active={value === "refine"}
        onClick={() => onChange("refine")}
        icon={<Wand2 className="h-4 w-4" />}
      >
        Ideas → Jira
      </Tab>
    </div>
  );
}

function Tab({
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
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        active
          ? "bg-[var(--color-bg)] text-[var(--color-fg)] shadow-sm"
          : "text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
