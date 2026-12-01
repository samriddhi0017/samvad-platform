"use client";

import type { TrendsResponse, TrendTopic } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Flame, TrendingUp } from "lucide-react";

// "burst" / "rising" describe the last 48 h of the data, not a spike months ago.
const RECENT_MS = 48 * 3600 * 1000;

function activeRecently(topic: TrendTopic, latest: number): boolean {
  return topic.series.some((s) => latest - new Date(s.bucket).getTime() <= RECENT_MS);
}

function burstingRecently(topic: TrendTopic, latest: number): boolean {
  return topic.series.some((s) => s.is_bursting && latest - new Date(s.bucket).getTime() <= RECENT_MS);
}

function Sparkline({ topic, bursting }: { topic: TrendTopic; bursting: boolean }) {
  const vals = topic.series.map((s) => s.volume);
  if (vals.length === 0) return null;
  const w = 88;
  const h = 26;
  const max = Math.max(1, ...vals);
  const step = vals.length > 1 ? w / (vals.length - 1) : w;
  const line = vals.map((v, i) => `${i === 0 ? "M" : "L"} ${(i * step).toFixed(1)} ${(h - (v / max) * h).toFixed(1)}`).join(" ");
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  const stroke = bursting ? "var(--amber)" : "var(--accent-2)";
  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={`sp-${topic.topic_key}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${topic.topic_key})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

export function TrendsPanel({ data }: { data: TrendsResponse }) {
  const topics = data.topics.slice(0, 7);
  const maxVol = Math.max(1, ...topics.map((t) => t.total_volume));
  const latest = Math.max(
    0,
    ...data.topics.flatMap((t) => t.series.map((s) => new Date(s.bucket).getTime())),
  );

  return (
    <div className="space-y-1.5">
      {topics.map((t, i) => {
        const bursting = burstingRecently(t, latest);
        const rising = t.is_rising && activeRecently(t, latest);
        return (
        <div
          key={t.topic_key}
          title={`Keywords: ${t.keywords.join(", ")}`}
          className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-[color:var(--panel-2)]"
          style={{ animation: `fadeUp 0.4s ${i * 0.04}s both` }}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-[color:var(--fg)]">#{t.label}</div>
            {(rising || bursting) && (
              <div className="mt-0.5 flex flex-wrap gap-1">
                {rising && (
                  <Badge tone="accent" className="whitespace-nowrap" title="Volume up since the topic appeared, with posts in the last 48 h">
                    <TrendingUp size={11} /> rising
                  </Badge>
                )}
                {bursting && (
                  <Badge tone="amber" className="whitespace-nowrap" title="Volume burst in the last 48 h of data">
                    <Flame size={11} /> burst
                  </Badge>
                )}
              </div>
            )}
          </div>
          <Sparkline topic={t} bursting={bursting} />
          <div className="w-16 shrink-0 sm:w-24">
            <div className="mb-1 text-right text-xs tabular-nums text-[color:var(--muted)]">{t.total_volume}</div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--track)]">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(t.total_volume / maxVol) * 100}%`,
                  background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                }}
              />
            </div>
          </div>
        </div>
        );
      })}
    </div>
  );
}
