"use client";

import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Share2,
  ShieldAlert,
  TrendingUp,
  Users2,
  Radio,
  Sparkles,
  ScrollText,
  FlaskConical,
  type LucideIcon,
} from "lucide-react";

export type ViewKey =
  | "playground"
  | "overview"
  | "network"
  | "coordination"
  | "trends"
  | "demographics"
  | "feed"
  | "ask"
  | "audit";

export const NAV: { key: ViewKey; label: string; icon: LucideIcon; group: string }[] = [
  { key: "playground", label: "Playground", icon: FlaskConical, group: "Demo" },
  { key: "overview", label: "Overview", icon: LayoutDashboard, group: "Analyze" },
  { key: "network", label: "Influence Network", icon: Share2, group: "Analyze" },
  { key: "coordination", label: "Coordination", icon: ShieldAlert, group: "Analyze" },
  { key: "trends", label: "Trends & Sentiment", icon: TrendingUp, group: "Analyze" },
  { key: "demographics", label: "Demographics", icon: Users2, group: "Analyze" },
  { key: "feed", label: "Live Feed", icon: Radio, group: "Sources" },
  { key: "ask", label: "Ask SAMVAD", icon: Sparkles, group: "Sources" },
  { key: "audit", label: "Audit Log", icon: ScrollText, group: "Sources" },
];

export function Sidebar({
  view,
  setView,
}: {
  view: ViewKey;
  setView: (v: ViewKey) => void;
}) {
  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  return (
    <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col p-4">
      <div className="glass mb-4 flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--accent)] via-[var(--violet)] to-[var(--accent-2)] text-lg font-bold text-black shadow-lg">
          स
        </div>
        <div>
          <div className="text-[15px] font-bold tracking-tight text-[color:var(--fg)]">SAMVAD</div>
          <div className="text-[10px] text-[color:var(--muted)]">Voices · Actors · Discourse</div>
        </div>
      </div>

      <nav className="glass flex-1 space-y-4 overflow-y-auto p-3">
        {groups.map((g) => (
          <div key={g}>
            <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-[color:var(--muted)]/70">
              {g}
            </div>
            <div className="space-y-1">
              {NAV.filter((n) => n.group === g).map((n) => {
                const active = view === n.key;
                const Icon = n.icon;
                return (
                  <button
                    key={n.key}
                    onClick={() => setView(n.key)}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
                      active
                        ? "bg-[color:var(--panel-2)] text-[color:var(--fg)] ring-1 ring-[color:var(--line)]"
                        : "text-[color:var(--muted)] hover:bg-[color:var(--panel-2)] hover:text-[color:var(--fg)]"
                    )}
                  >
                    <Icon
                      size={17}
                      className={cn("shrink-0 transition", active ? "text-[color:var(--accent)]" : "text-[color:var(--muted)] group-hover:text-[color:var(--fg)]")}
                    />
                    <span className="truncate">{n.label}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[color:var(--accent)]" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="glass mt-4 p-3 text-[10px] leading-relaxed text-[color:var(--muted)]">
        <span className="text-[color:var(--fg)]">Privacy by design.</span> Aggregate-only demographics · hashed handles · audited queries.
      </div>
    </aside>
  );
}
