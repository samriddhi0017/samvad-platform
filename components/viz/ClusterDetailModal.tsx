"use client";

import { useEffect, useMemo, useState } from "react";
import { getClusterDetail, type ClusterDetail } from "@/lib/api";
import { useDashboard } from "@/components/DataProvider";
import { RadialGauge } from "@/components/ui/RadialGauge";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { communityColor, short } from "@/lib/utils";
import { X, Users, Clock, Hash, Copy, ShieldAlert } from "lucide-react";

function Signal({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div>
      <div className="flex justify-between text-[11px]">
        <span className="text-[color:var(--muted)]">{label}</span>
        <span className="tabular-nums text-[color:var(--fg)]">{pct}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--track)]">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--rose), var(--amber))" }} />
      </div>
    </div>
  );
}

export function ClusterDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { scope, data } = useDashboard();
  const [detail, setDetail] = useState<ClusterDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError(null);
    getClusterDetail(id, scope)
      .then((d) => active && setDetail(d))
      .catch((e) => active && setError(String(e)));
    return () => {
      active = false;
    };
  }, [id, scope]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const commOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of data.graph?.nodes ?? []) m.set(n.account_uid, n.community);
    return m;
  }, [data.graph]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "color-mix(in srgb, var(--bg) 55%, transparent)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <div
        className="glass animate-fade-up max-h-[88vh] w-full max-w-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-6 pt-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[color:var(--rose)]/15 text-[color:var(--rose)] ring-1 ring-[color:var(--rose)]/25">
              <ShieldAlert size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-mono text-sm font-semibold text-[color:var(--fg)]">{id}</h3>
                {detail && <Badge tone="rose">{detail.verdict}</Badge>}
                {detail?.synthetic && <Badge tone="amber">synthetic demo data</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-[color:var(--muted)]">Coordinated-cluster evidence · flagged for human review</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="chip flex h-8 w-8 items-center justify-center rounded-full text-[color:var(--muted)] hover:text-[color:var(--fg)]"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 pb-6 pt-4">
          {error && <p className="text-sm text-[color:var(--rose)]">{error}</p>}
          {!detail && !error && (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          )}

          {detail && (
            <div className="space-y-5">
              {detail.synthetic && (
                <p className="rounded-xl border border-[color:var(--amber)]/30 bg-[color:var(--amber)]/[0.07] px-3 py-2 text-xs leading-relaxed text-[color:var(--fg)]">
                  Every post in this cluster is from SAMVAD&apos;s synthetic demo scenario (platform &quot;demo&quot;): generated test accounts seeded to validate the detector, not real accounts.
                </p>
              )}
              {/* scores */}
              <div className="flex items-center gap-5 rounded-2xl bg-[color:var(--panel)] p-4 ring-1 ring-[color:var(--line)]">
                <RadialGauge value={detail.coordination_score} color="var(--rose)" label={detail.coordination_score.toFixed(2)} sublabel="score" size={76} />
                <div className="grid flex-1 gap-2.5">
                  <Signal label="Confidence" value={detail.confidence} />
                  <Signal label="Temporal synchrony" value={detail.synchrony} />
                  <Signal label="Content similarity" value={detail.content_similarity} />
                  <Signal label="Avg. bot-likelihood" value={detail.avg_bot_score} />
                </div>
              </div>

              {/* why flagged */}
              <div>
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                  <Clock size={13} /> Why it was flagged
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--muted)]">
                  <span className="chip rounded-full px-2.5 py-1">
                    synchrony window ≈ <span className="text-[color:var(--fg)]">{detail.evidence.synchrony_window_seconds.toFixed(0)}s</span>
                  </span>
                  <span className="chip rounded-full px-2.5 py-1">
                    <Users size={12} className="mr-1 inline" /> <span className="text-[color:var(--fg)]">{detail.size}</span> accounts
                  </span>
                  {detail.evidence.shared_hashtags.map((h) => (
                    <span key={h} className="chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[color:var(--fg)]">
                      <Hash size={11} />{h.replace(/^#/, "")}
                    </span>
                  ))}
                </div>
              </div>

              {/* near-duplicate examples */}
              {detail.evidence.near_duplicate_examples.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                    <Copy size={13} /> Near-duplicate content
                  </div>
                  <div className="space-y-2">
                    {detail.evidence.near_duplicate_examples.slice(0, 5).map((ex, i) => (
                      <div key={i} className="rounded-xl border-l-2 border-[color:var(--rose)]/50 bg-[color:var(--panel)] px-3 py-2 text-[13px] leading-relaxed text-[color:var(--fg)]">
                        “{ex}”
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* member accounts */}
              <div>
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                  <Users size={13} /> Member accounts ({detail.account_uids.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detail.account_uids.map((uid) => {
                    const c = commOf.get(uid) ?? -1;
                    return (
                      <span key={uid} className="chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] text-[color:var(--fg)]">
                        <span className="h-2 w-2 rounded-full" style={{ background: communityColor(c) }} />
                        @{short(uid, 10)}
                      </span>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[color:var(--muted)]">
                Coordination is inferred from multiple signals with a confidence band and requires human review. It is not a definitive verdict.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
