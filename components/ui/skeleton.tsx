import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-lg", className)} />;
}

export function EmptyState({
  label = "No data yet — run analysis",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full min-h-32 items-center justify-center rounded-xl border border-dashed border-[color:var(--line-strong)] text-xs text-[color:var(--muted)]",
        className
      )}
    >
      {label}
    </div>
  );
}
