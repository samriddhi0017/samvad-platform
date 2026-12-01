"use client";

import { useEffect, useRef, useState } from "react";
import type { TimelineResponse } from "@/lib/api";
import { fmtTime, platformName } from "@/lib/utils";
import { Pause, Play } from "lucide-react";

export interface Frame {
  ts: string;
  activeUids: Set<string>;
  cumulative: number;
  total: number;
  accounts: number;
  clusterActive: number;
}

export function computeFrame(timeline: TimelineResponse, scrub: number): Frame | null {
  const events = timeline.events;
  if (events.length === 0) return null;
  const n = events.length;
  const idx = Math.max(0, Math.min(n - 1, Math.floor(scrub * (n - 1))));
  const upto = events.slice(0, idx + 1);
  const activeUids = new Set(upto.map((e) => e.account_uid));
  return {
    ts: events[idx].ts,
    activeUids,
    cumulative: upto.length,
    total: n,
    accounts: activeUids.size,
    clusterActive: upto.filter((e) => e.in_cluster).length,
  };
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-[color:var(--panel)] px-3 py-2 ring-1 ring-[color:var(--line)]">
      <div className="text-sm font-semibold tabular-nums text-[color:var(--fg)]">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-[color:var(--muted)]">{label}</div>
    </div>
  );
}

export function TimelineReplay({
  timeline,
  scrub,
  onScrub,
}: {
  timeline: TimelineResponse;
  scrub: number;
  onScrub: (v: number) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const raf = useRef<number | null>(null);
  const scrubRef = useRef(scrub);
  const onScrubRef = useRef(onScrub);
  scrubRef.current = scrub;
  onScrubRef.current = onScrub;
  const frame = computeFrame(timeline, scrub);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const next = scrubRef.current + dt * 0.18;
      if (next >= 1) {
        onScrubRef.current(1);
        setPlaying(false);
        return;
      }
      onScrubRef.current(next);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [playing]);

  if (!frame) return null;

  const origins = timeline.origins ?? [];

  return (
    <div className="space-y-3">
      {origins.length > 0 && (
        <div className="rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-2.5">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">
            Where it started · spread order
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {origins.map((o, i) => (
              <span key={o.platform} className="inline-flex items-center gap-1.5">
                {i > 0 && <span className="text-[color:var(--muted)]">→</span>}
                <span
                  className="chip inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px]"
                  title={o.text}
                >
                  {i === 0 && <span className="pulse-dot text-[color:var(--emerald)]">●</span>}
                  <span className="font-semibold text-[color:var(--fg)]">{platformName(o.platform)}</span>
                  <span className="font-mono text-[10px] text-[color:var(--muted)]">{fmtTime(o.ts)}</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            if (scrub >= 1) onScrub(0);
            setPlaying((p) => !p);
          }}
          className="glass-btn flex h-9 w-9 items-center justify-center rounded-full text-[color:var(--fg)]"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(scrub * 1000)}
          onChange={(e) => {
            setPlaying(false);
            onScrub(Number(e.target.value) / 1000);
          }}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[color:var(--track)] accent-[color:var(--accent)]"
          style={{
            background: `linear-gradient(90deg, var(--accent) ${scrub * 100}%, var(--track) ${scrub * 100}%)`,
          }}
        />
        <span className="w-28 text-right font-mono text-[11px] text-[color:var(--muted)]">{fmtTime(frame.ts)}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <Stat label="posts" value={frame.cumulative} />
        <Stat label="of total" value={frame.total} />
        <Stat label="accounts" value={frame.accounts} />
        <Stat label="cluster posts" value={frame.clusterActive} />
      </div>
    </div>
  );
}
