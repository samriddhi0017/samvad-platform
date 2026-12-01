"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleMinus, CircleX, LoaderCircle } from "lucide-react";
import { GlassCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { StageStatus } from "@/lib/playground";

export interface StageState {
  id: string;
  title: string;
  status: StageStatus;
  progress: number | null;
  message: string | null;
  model: string | null;
  elapsed_ms: number | null;
  output: Record<string, unknown> | null;
  /** Latest progress-event output (e.g. the partial transcript) until the terminal event lands. */
  live: Record<string, unknown> | null;
  /** Client clock when the `running` event arrived; drives the ticking timer only. */
  startedAt: number;
}

export function StatusIcon({ status, size = 18 }: { status: StageStatus; size?: number }) {
  switch (status) {
    case "running":
    case "progress":
      return <LoaderCircle size={size} className="animate-spin text-[color:var(--accent)]" aria-label="running" />;
    case "done":
      return <CircleCheck size={size} className="text-[color:var(--emerald)]" aria-label="done" />;
    case "skipped":
      return <CircleMinus size={size} className="text-[color:var(--amber)]" aria-label="skipped" />;
    case "error":
      return <CircleX size={size} className="text-[color:var(--rose)]" aria-label="error" />;
    default:
      return (
        <span className="flex items-center justify-center" style={{ width: size, height: size }} aria-label="pending">
          <span className="h-2 w-2 rounded-full bg-[color:var(--muted)]/50" />
        </span>
      );
  }
}

/** Real wall-clock seconds for a stage: the server's elapsed_ms once known, else a live tick. */
function Elapsed({ stage }: { stage: StageState }) {
  const active = stage.status === "running" || stage.status === "progress";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  const ms = active ? Math.max(now - stage.startedAt, stage.elapsed_ms ?? 0) : stage.elapsed_ms;
  if (ms == null) return null;
  return <span className="tabular-nums text-[11px] text-[color:var(--muted)]">{(ms / 1000).toFixed(1)} s</span>;
}

export function StageCard({
  stage,
  index,
  children,
}: {
  stage: StageState;
  index: number;
  children?: React.ReactNode;
}) {
  const active = stage.status === "running" || stage.status === "progress";
  const terminal = stage.status === "done" || stage.status === "skipped" || stage.status === "error";
  return (
    <GlassCard
      data-testid={`stage-${stage.id}`}
      data-status={stage.status}
      className={cn(
        "animate-fade-up p-4 transition",
        active && "ring-1 ring-[color:var(--accent)]/40",
        stage.status === "error" && "ring-1 ring-[color:var(--rose)]/40",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex flex-col items-center pt-0.5">
          <StatusIcon status={stage.status} />
          <span className="mt-1 text-[9px] tabular-nums text-[color:var(--muted)]">{String(index + 1).padStart(2, "0")}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold tracking-tight text-[color:var(--fg)]">{stage.title}</h4>
            {stage.model && <Badge tone="violet">{stage.model}</Badge>}
            {stage.output?.reused != null && <Badge data-testid="local-cache">local cache</Badge>}
            <Badge
              tone={
                stage.status === "done" ? "emerald" : stage.status === "skipped" ? "amber" : stage.status === "error" ? "rose" : "accent"
              }
            >
              {stage.status === "progress" ? "running" : stage.status}
            </Badge>
            <span className="ml-auto">
              <Elapsed stage={stage} />
            </span>
          </div>

          {active && stage.progress != null && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-[color:var(--track)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] transition-[width] duration-300"
                style={{ width: `${Math.max(2, Math.min(100, stage.progress * 100))}%` }}
              />
            </div>
          )}

          {stage.message && (
            <p
              className={cn(
                "mt-1.5 text-xs leading-relaxed",
                stage.status === "error" ? "text-[color:var(--rose)]" : "text-[color:var(--muted)]",
                active && stage.id === "transcribe" && "line-clamp-1",
              )}
            >
              {stage.message}
            </p>
          )}

          {(terminal || stage.live) && children && <div className="mt-3">{children}</div>}
        </div>
      </div>
    </GlassCard>
  );
}
