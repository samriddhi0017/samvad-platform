"use client";

import type { TrendsResponse, TrendTopic } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Flame, TrendingUp } from "lucide-react";

function Sparkline({ topic }: { topic: TrendTopic }) {
  const vals = topic.series.map((s) => s.volume);
  if (vals.length === 0) return null;
  const w = 88;
  const h = 26;
  const max = Math.max(1, ...vals);
  const step = vals.length > 1 ? w / (vals.length - 1) : w;
  const line = vals.map((v, i) => `${i === 0 ? "M" : "L"} ${(i * step).toFixed(1)} ${(h - (v / max) * h).toFixed(1)}`).join(" ");
  const area = `${line} L ${w} ${h} L 0 ${h} Z`;
  const bursting = topic.series.some((s) => s.is_bursting);
  const stroke = bursting ? "var(--amber)" : "var(--accent-2)";
  return (
    <svg width={w} height={h} className="overflow-visible">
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

  return (
    <div className="space-y-1.5">
      {topics.map((t, i) => (
        <div
          key={t.topic_key}
          className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-[color:var(--panel-2)]"
          style={{ animation: `fadeUp 0.4s ${i * 0.04}s both` }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-sm font-medium text-[color:var(--fg)]">#{t.label}</span>
            {t.is_rising && (
              <Badge tone="accent">
                <TrendingUp size={11} /> rising
              </Badge>
            )}
            {t.series.some((s) => s.is_bursting) && (
              <Badge tone="amber">
                <Flame size={11} /> burst
              </Badge>
            )}
          </div>
          <Sparkline topic={t} />
          <div className="w-24">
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
      ))}
    </div>
  );
}
