import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium tracking-wide ring-1 backdrop-blur",
  {
    variants: {
      tone: {
        neutral: "bg-[color:var(--panel-2)] text-[color:var(--muted)] ring-[color:var(--line)]",
        accent: "bg-[color:var(--accent)]/15 text-[#b9c2ff] ring-[color:var(--accent)]/25",
        emerald: "bg-[color:var(--emerald)]/12 text-[#7ff0c6] ring-[color:var(--emerald)]/25",
        rose: "bg-[color:var(--rose)]/12 text-[#ffa9ba] ring-[color:var(--rose)]/25",
        amber: "bg-[color:var(--amber)]/14 text-[#ffd39b] ring-[color:var(--amber)]/25",
        violet: "bg-[color:var(--violet)]/14 text-[#d3beff] ring-[color:var(--violet)]/25",
      },
    },
    defaultVariants: { tone: "neutral" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badge> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badge({ tone }), className)} {...props} />;
}
