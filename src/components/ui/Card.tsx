import { clsx } from "clsx";
import type { HTMLAttributes } from "react";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={clsx(
        "rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset]",
        className,
      )}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={clsx("px-6 pt-5 pb-4 border-b border-[var(--color-border)]", className)}
    />
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={clsx("p-6", className)} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={clsx(
        "px-6 py-4 border-t border-[var(--color-border)] flex items-center justify-end gap-3",
        className,
      )}
    />
  );
}
