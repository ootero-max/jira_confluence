"use client";

import { clsx } from "clsx";
import type {
  InputHTMLAttributes,
  TextareaHTMLAttributes,
  SelectHTMLAttributes,
  ReactNode,
} from "react";

interface LabelProps {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, required, children, className }: LabelProps) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium text-[var(--color-fg-muted)] tracking-wide uppercase">
        {label}
        {required && <span className="ml-1 text-[var(--color-danger)]">*</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-[var(--color-fg-subtle)]">{hint}</span>}
    </label>
  );
}

const inputBase =
  "w-full rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-fg)] placeholder:text-[var(--color-fg-subtle)] transition-colors hover:border-[var(--color-border-strong)] focus:outline-none focus:border-[var(--color-accent)] focus:ring-1 focus:ring-[var(--color-accent)]";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(inputBase, props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(inputBase, "min-h-[80px] resize-y leading-relaxed", props.className)}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={clsx(
        inputBase,
        "appearance-none bg-[var(--color-surface-2)] pr-8",
        props.className,
      )}
    />
  );
}
