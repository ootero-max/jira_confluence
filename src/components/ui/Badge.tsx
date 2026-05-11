import { clsx } from "clsx";
import type { HTMLAttributes } from "react";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

interface Props extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

const tones: Record<Tone, string> = {
  neutral:
    "bg-[var(--color-surface-2)] text-[var(--color-fg-muted)] border-[var(--color-border)]",
  accent:
    "bg-[color-mix(in_oklch,var(--color-accent)_15%,transparent)] text-[var(--color-accent-strong)] border-[color-mix(in_oklch,var(--color-accent)_35%,transparent)]",
  success:
    "bg-[color-mix(in_oklch,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_oklch,var(--color-success)_35%,transparent)]",
  warning:
    "bg-[color-mix(in_oklch,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_oklch,var(--color-warning)_35%,transparent)]",
  danger:
    "bg-[color-mix(in_oklch,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_oklch,var(--color-danger)_35%,transparent)]",
};

export function Badge({ tone = "neutral", className, ...rest }: Props) {
  return (
    <span
      {...rest}
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
    />
  );
}
