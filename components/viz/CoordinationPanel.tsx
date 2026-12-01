"use client";

import type { ClustersResponse } from "@/lib/api";
import { RadialGauge } from "@/components/ui/RadialGauge";
import { Badge } from "@/components/ui/badge";
import { platformName } from "@/lib/utils";
import { ArrowRight, FlaskConical, ShieldAlert, Users } from "lucide-react";

function Signal({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="flex justify-between text-[11px]">
        <span className="text-[color:var(--muted)]">{label}</span>
        <span className="tabular-nums text-[color:var(--fg)]">{pct}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--track)]">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--rose), var(--amber))" }}
        />
      </div>
    </div>
  );
}

export function CoordinationPanel({
  data,
  onSelect,
}: {
  data: ClustersResponse;
  onSelect?: (id: string) => void;
}) {
  if (data.clusters.length === 0) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 text-sm text-[color:var(--muted)]">
        <ShieldAlert className="text-[color:var(--emerald)]" />
        No coordinated clusters detected in scope.
      </div>
    );
  }

  const synthetic = data.clusters.filter((c) => c.synthetic).length;
  return (
    <div className="space-y-3">
      {synthetic > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-[color:var(--amber)]/30 bg-[color:var(--amber)]/[0.07] px-3 py-2 text-xs leading-relaxed text-[color:var(--fg)]">
          <FlaskConical size={14} className="mt-0.5 shrink-0 text-[color:var(--amber)]" />
          <span>
            {synthetic === data.clusters.length
              ? `All ${synthetic} cluster${synthetic > 1 ? "s" : ""} below come from SAMVAD's synthetic demo scenario (platform "demo"), seeded to validate the detector. None of the collected real posts currently form a coordinated cluster.`
              : `${synthetic} of ${data.clusters.length} clusters come from SAMVAD's synthetic demo scenario (platform "demo"), seeded to validate the detector; the rest are from collected posts.`}
          </span>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {data.clusters.map((c, i) => (
          <div
            key={c.cluster_id}
            role={onSelect ? "button" : undefined}
            tabIndex={onSelect ? 0 : undefined}
            onClick={() => onSelect?.(c.cluster_id)}
            onKeyDown={(e) => onSelect && (e.key === "Enter" || e.key === " ") && onSelect(c.cluster_id)}
            className={`rounded-2xl border border-[color:var(--rose)]/20 bg-[color:var(--rose)]/[0.05] p-4 transition ${
              onSelect ? "cursor-pointer hover:border-[color:var(--rose)]/45 hover:bg-[color:var(--rose)]/[0.09]" : ""
            }`}
            style={{ animation: `fadeUp 0.4s ${i * 0.06}s both` }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs text-[color:var(--fg)]">{c.cluster_id}</span>
                <Badge tone="rose" className="whitespace-nowrap">{c.verdict}</Badge>
                {c.synthetic && <Badge tone="amber" className="whitespace-nowrap">synthetic demo data</Badge>}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-[color:var(--muted)]" title={`${c.size} accounts`}>
                <Users size={13} /> {c.size}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-4">
              <RadialGauge
                value={c.coordination_score}
                color="var(--rose)"
                label={c.coordination_score.toFixed(2)}
                sublabel="score"
              />
              <div className="flex-1 space-y-2">
                <Signal label="Confidence" value={c.confidence} />
                <Signal label="Synchrony" value={c.synchrony} />
                <Signal label="Content similarity" value={c.content_similarity} />
              </div>
            </div>

            {c.platforms && Object.keys(c.platforms).length > 0 && (
              <div className="mt-2 text-[11px] text-[color:var(--muted)]">
                Posts:{" "}
                {Object.entries(c.platforms)
                  .sort((a, b) => b[1] - a[1])
                  .map(([p, n]) => `${n} ${platformName(p)}`)
                  .join(" · ")}
              </div>
            )}
            {onSelect && (
              <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-[color:var(--rose)]">
                View evidence <ArrowRight size={12} />
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-[color:var(--muted)]">{data.note}</p>
    </div>
  );
}
