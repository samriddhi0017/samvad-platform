"use client";

import type { DashboardData } from "@/components/DataProvider";
import { compact, SYNTHETIC_PLATFORM } from "@/lib/utils";
import { Activity, Network, ShieldAlert, TrendingUp, Users, Radio } from "lucide-react";

function Tile({
  icon,
  label,
  value,
  accent,
  hint,
  delay,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
  hint?: string;
  delay: number;
  title?: string;
}) {
  return (
    <div
      title={title}
      className="glass glass-hover flex items-center gap-3 p-4"
      style={{ animation: `fadeUp 0.5s ${delay}s both` }}
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1"
        style={{ background: `${accent}1f`, color: accent, boxShadow: `inset 0 0 0 1px ${accent}33` }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xl font-semibold leading-none tracking-tight text-[color:var(--fg)]">{value}</div>
        <div className="mt-1 text-[11px] leading-tight text-[color:var(--muted)]">{hint ?? label}</div>
      </div>
    </div>
  );
}

export function KpiTiles({ data }: { data: DashboardData }) {
  const accounts = data.graph?.node_count ?? 0;
  const edges = data.graph?.edge_count ?? 0;
  const communities = data.graph?.community_count ?? 0;
  const clusters = data.clusters?.clusters.length ?? 0;
  const posts = data.posts?.total ?? 0;
  const trends = data.trends?.topics.length ?? 0;
  // The synthetic demo generator is not a source; bridge-sourced connectors count only when reachable.
  const realSources = data.sources?.connectors.filter((c) => c.platform !== SYNTHETIC_PLATFORM) ?? [];
  const sources = realSources.filter((c) => c.available).length;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <Tile icon={<Users size={19} />} label="Accounts" value={compact(accounts)} accent="#7c8bff" hint="Accounts tracked" delay={0} title="Accounts in the interaction graph: post authors plus the accounts they mention or reply to" />
      <Tile icon={<Network size={19} />} label="Connections" value={compact(edges)} accent="#3dd0e3" hint="Network edges" delay={0.05} />
      <Tile icon={<Activity size={19} />} label="Communities" value={String(communities)} accent="#a577ff" hint="Communities" delay={0.1} />
      <Tile icon={<ShieldAlert size={19} />} label="Clusters" value={String(clusters)} accent="#ff6b8b" hint="Coordinated clusters" delay={0.15} />
      <Tile icon={<TrendingUp size={19} />} label="Trends" value={String(trends)} accent="#ffb454" hint="Trending topics" delay={0.2} />
      <Tile icon={<Radio size={19} />} label="Sources" value={`${sources} / ${realSources.length}`} accent="#34e0a1" hint="Live sources" delay={0.25} title="Connectors that can collect right now, out of all real connectors (the synthetic demo generator is not counted)" />
    </div>
  );
}
