"use client";

import type { DemographicsResponse } from "@/lib/api";
import { communityColor } from "@/lib/utils";
import { EmptyState } from "@/components/ui/skeleton";

const DIMS: { key: string; label: string }[] = [
  { key: "language", label: "Language" },
  { key: "age_band", label: "Age band" },
  { key: "interest", label: "Interests" },
  { key: "region", label: "Region" },
];

export function DemographicsPanel({ data }: { data: DemographicsResponse }) {
  if (data.suppressed) {
    return <EmptyState label="Cohort too small — suppressed for privacy" />;
  }
  if (data.buckets.length === 0) {
    return <EmptyState label="No demographic signal in scope" />;
  }

  return (
    <div className="space-y-4">
      <div className="text-xs text-[color:var(--muted)]">
        Aggregate, anonymized · cohort size <span className="text-[color:var(--fg)]">{data.cohort_size}</span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {DIMS.map((dim) => {
          const rows = data.buckets
            .filter((b) => b.dimension === dim.key)
            .sort((a, b) => b.share - a.share);
          if (rows.length === 0) return null;
          return (
            <div key={dim.key}>
              <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[color:var(--muted)]">
                {dim.label}
              </div>
              <div className="space-y-2">
                {rows.map((b, i) => (
                  <div key={b.bucket}>
                    <div className="flex justify-between text-xs">
                      <span className="text-[color:var(--fg)]">{b.bucket}</span>
                      <span className="tabular-nums text-[color:var(--muted)]">
                        {(b.share * 100).toFixed(0)}%
                        <span className="ml-1 opacity-60">· conf {b.confidence.toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[color:var(--track)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${b.share * 100}%`,
                          background: `linear-gradient(90deg, ${communityColor(i)}, ${communityColor(i + 2)})`,
                          opacity: 0.55 + b.confidence * 0.4,
                          transition: "width 0.8s cubic-bezier(0.2,0.8,0.2,1)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-[color:var(--muted)]">{data.note}</p>
    </div>
  );
}
