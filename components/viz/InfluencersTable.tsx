"use client";

import type { Influencer } from "@/lib/api";
import { communityColor, short } from "@/lib/utils";

export function InfluencersTable({ influencers }: { influencers: Influencer[] }) {
  if (influencers.length === 0) {
    return <div className="py-6 text-center text-sm text-[color:var(--muted)]">No influencers yet.</div>;
  }
  const maxPr = Math.max(...influencers.map((i) => i.pagerank), 1e-9);

  return (
    <div className="overflow-hidden">
      <div className="grid grid-cols-[1.4rem_1fr_5rem_3rem] items-center gap-2 px-2 pb-2 text-[10px] font-medium uppercase tracking-wider text-[color:var(--muted)]">
        <span>#</span>
        <span>Account</span>
        <span className="text-right">PageRank</span>
        <span className="text-right">Comm.</span>
      </div>
      <div className="space-y-0.5">
        {influencers.map((inf, i) => (
          <div
            key={inf.account_uid}
            className="grid grid-cols-[1.4rem_1fr_5rem_3rem] items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-[color:var(--panel-2)]"
          >
            <span className="text-xs tabular-nums text-[color:var(--muted)]">{i + 1}</span>
            <div className="min-w-0">
              <div className="truncate font-mono text-xs text-[color:var(--fg)]">@{short(inf.account_uid, 12)}</div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-[color:var(--track)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(inf.pagerank / maxPr) * 100}%`,
                    background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                  }}
                />
              </div>
            </div>
            <span className="text-right text-xs tabular-nums text-[color:var(--fg)]">{inf.pagerank.toFixed(4)}</span>
            <span className="flex items-center justify-end gap-1 text-xs text-[color:var(--muted)]">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: communityColor(inf.community) }} />
              {inf.community < 0 ? "—" : inf.community}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
