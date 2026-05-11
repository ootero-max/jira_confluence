"use client";

import { clsx } from "clsx";
import { Check } from "lucide-react";
import { STEPS, type Step } from "@/store/useAppStore";

interface Props {
  current: Step;
}

export function Stepper({ current }: Props) {
  const currentIdx = STEPS.findIndex((s) => s.id === current);

  return (
    <nav className="flex items-center justify-center gap-2 sm:gap-3">
      {STEPS.map((step, idx) => {
        const state =
          idx < currentIdx ? "done" : idx === currentIdx ? "active" : "upcoming";
        return (
          <div key={step.id} className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              <div
                className={clsx(
                  "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-all duration-200",
                  state === "done" &&
                    "bg-[var(--color-accent)] border-[var(--color-accent)] text-white",
                  state === "active" &&
                    "bg-[var(--color-surface-2)] border-[var(--color-accent)] text-[var(--color-accent-strong)] ring-4 ring-[color-mix(in_oklch,var(--color-accent)_15%,transparent)]",
                  state === "upcoming" &&
                    "bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-fg-subtle)]",
                )}
              >
                {state === "done" ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={clsx(
                  "text-sm hidden sm:inline transition-colors",
                  state === "done" && "text-[var(--color-fg-muted)]",
                  state === "active" && "font-medium text-[var(--color-fg)]",
                  state === "upcoming" && "text-[var(--color-fg-subtle)]",
                )}
              >
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={clsx(
                  "h-px w-6 sm:w-10 transition-colors",
                  idx < currentIdx
                    ? "bg-[var(--color-accent)]"
                    : "bg-[var(--color-border)]",
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
