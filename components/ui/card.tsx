import * as React from "react";
import { cn } from "@/lib/utils";

export function GlassCard({
  className,
  hover,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return <div className={cn("glass", hover && "glass-hover", className)} {...props} />;
}

export function CardHeader({
  title,
  subtitle,
  icon,
  action,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4", className)}>
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[color:var(--panel-2)] text-[color:var(--accent)] ring-1 ring-[color:var(--line)]">
            {icon}
          </div>
        )}
        <div>
          <h3 className="text-[15px] font-semibold leading-tight tracking-tight text-[color:var(--fg)]">
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-[color:var(--muted)]">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5 pt-4", className)} {...props} />;
}
