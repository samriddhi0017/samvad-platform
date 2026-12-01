"use client";

import { useMemo, useState } from "react";
import type { SentimentTimeseries } from "@/lib/api";
import { fmtTime, sentimentColor } from "@/lib/utils";

const W = 640;
const H = 262;
const PAD = { l: 10, r: 10, t: 16, b: 30 }; // bottom band holds the date axis
const AXIS_TICKS = 6;

/** Bucket label: a calendar date for daily buckets (UTC, as bucketed), else date + time. */
function fmtBucket(iso: string, interval: string, withYear: boolean): string {
  if (interval !== "day") return fmtTime(iso);
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "2-digit" } : {}),
    timeZone: "UTC",
  });
}
const POL_H = 150; // polarity band height
const VOL_H = 44; // volume band height at the bottom

/** Catmull-Rom → cubic bezier for a smooth line through points. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SentimentChart({ data }: { data: SentimentTimeseries }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const pts = data.points;

  const geom = useMemo(() => {
    if (pts.length === 0) return null;
    const iw = W - PAD.l - PAD.r;
    const polTop = PAD.t;
    const zeroY = polTop + POL_H / 2;
    const volBase = H - PAD.b;
    const volTop = volBase - VOL_H;
    const maxCount = Math.max(1, ...pts.map((p) => p.count));

    const xs = (i: number) => PAD.l + (pts.length === 1 ? iw / 2 : (i / (pts.length - 1)) * iw);
    const ys = (v: number) => zeroY - (Math.max(-1, Math.min(1, v)) * (POL_H / 2 - 6));

    // rolling mean (window 3) so the trend line reads cleanly instead of whipsawing
    const smooth = pts.map((_, i) => {
      const a = pts[i - 1]?.avg_polarity ?? pts[i].avg_polarity;
      const b = pts[i].avg_polarity;
      const c = pts[i + 1]?.avg_polarity ?? pts[i].avg_polarity;
      return (a + b + c) / 3;
    });

    const linePts = smooth.map((v, i) => ({ x: xs(i), y: ys(v) }));
    const line = smoothPath(linePts);
    const area =
      `M ${linePts[0].x.toFixed(1)} ${zeroY} ` +
      smoothPath(linePts).replace(/^M/, "L") +
      ` L ${linePts[linePts.length - 1].x.toFixed(1)} ${zeroY} Z`;

    const bars = pts.map((p, i) => ({
      x: xs(i),
      h: Math.max(1.5, (p.count / maxCount) * VOL_H),
      color: sentimentColor(p.avg_polarity),
    }));

    // Date axis: evenly spaced ticks over the plotted buckets (always first and last).
    const n = Math.min(AXIS_TICKS, pts.length);
    const tickIdx =
      n <= 1 ? [0] : Array.from(new Set(Array.from({ length: n }, (_, i) => Math.round((i * (pts.length - 1)) / (n - 1)))));
    const years = new Set(pts.map((p) => new Date(p.bucket).getUTCFullYear()));
    const withYear = years.size > 1;
    const ticks = tickIdx.map((i) => ({
      x: xs(i),
      label: fmtBucket(pts[i].bucket, data.interval, withYear),
      anchor: (tickIdx.length > 1 && i === 0 ? "start" : i === pts.length - 1 && tickIdx.length > 1 ? "end" : "middle") as
        | "start"
        | "middle"
        | "end",
    }));
    return { xs, ys, line, area, bars, zeroY, volBase, iw, ticks, withYear };
  }, [pts, data.interval]);

  if (!geom) return null;
  const bw = Math.max(2, geom.iw / pts.length - 2.5);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: H }} onMouseLeave={() => setHoverIdx(null)}>
        <defs>
          <linearGradient id="sentArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.42" />
            <stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="sentLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>

        {/* zero baseline + guide lines */}
        <line x1={PAD.l} x2={W - PAD.r} y1={geom.zeroY} y2={geom.zeroY} stroke="var(--line-strong)" strokeDasharray="2 5" />
        <text x={PAD.l} y={geom.zeroY - 4} fontSize="9" fill="var(--muted)">neutral</text>

        {/* polarity area + smooth line */}
        <path d={geom.area} fill="url(#sentArea)" />
        <path d={geom.line} fill="none" stroke="url(#sentLine)" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />

        {/* volume bars */}
        {geom.bars.map((b, i) => (
          <rect
            key={i}
            x={b.x - bw / 2}
            y={geom.volBase - b.h}
            width={bw}
            height={b.h}
            rx={1.5}
            fill={b.color}
            opacity={hoverIdx === i ? 0.95 : 0.5}
          />
        ))}
        <text x={PAD.l} y={geom.volBase - VOL_H - 2} fontSize="9" fill="var(--muted)">volume</text>
        {/* date axis */}
        <line x1={PAD.l} x2={W - PAD.r} y1={geom.volBase + 1} y2={geom.volBase + 1} stroke="var(--line-strong)" />
        {geom.ticks.map((t) => (
          <g key={t.x}>
            <line x1={t.x} x2={t.x} y1={geom.volBase + 1} y2={geom.volBase + 5} stroke="var(--line-strong)" />
            <text x={t.x} y={H - 9} fontSize="10" textAnchor={t.anchor} fill="var(--muted)">
              {t.label}
            </text>
          </g>
        ))}

        {/* hover targets */}
        {pts.map((p, i) => (
          <g key={i}>
            <rect x={geom.xs(i) - bw / 2 - 1} y={0} width={bw + 2} height={H} fill="transparent" onMouseEnter={() => setHoverIdx(i)} />
            {hoverIdx === i && (
              <>
                <line x1={geom.xs(i)} x2={geom.xs(i)} y1={PAD.t} y2={geom.volBase} stroke="var(--line-strong)" strokeWidth={1} />
                <circle cx={geom.xs(i)} cy={geom.ys(p.avg_polarity)} r={4} fill="var(--bg)" stroke="var(--accent)" strokeWidth={2.5} />
              </>
            )}
          </g>
        ))}
      </svg>

      {hoverIdx !== null && pts[hoverIdx] && (
        <div className="pointer-events-none absolute right-3 top-2 rounded-lg px-3 py-1.5 text-[11px] chip">
          <div className="text-[color:var(--fg)]">{fmtBucket(pts[hoverIdx].bucket, data.interval, geom.withYear)}</div>
          <div className="text-[color:var(--muted)]">
            polarity <span style={{ color: sentimentColor(pts[hoverIdx].avg_polarity) }}>{pts[hoverIdx].avg_polarity.toFixed(2)}</span> · vol{" "}
            <span className="text-[color:var(--fg)]">{pts[hoverIdx].count}</span>
          </div>
        </div>
      )}
    </div>
  );
}
