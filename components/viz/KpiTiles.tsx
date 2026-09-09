"use client";

import type { DashboardData } from "@/components/DataProvider";
import { compact } from "@/lib/utils";
import { Activity, Network, ShieldAlert, TrendingUp, Users, Radio } from "lucide-react";

function Tile({
  icon,
  label,
  value,
  accent,
  hint,
  delay,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
  hint?: string;
  delay: number;
}) {
  return (
    <div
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
        <div className="mt-1 truncate text-[11px] text-[color:var(--muted)]">{hint ?? label}</div>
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
  const sources = data.sources?.connectors.filter((c) => c.available).length ?? 0;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <Tile icon={<Users size={19} />} label="Accounts" value={compact(accounts)} accent="#7c8bff" hint="Accounts tracked" delay={0} />
      <Tile icon={<Network size={19} />} label="Connections" value={compact(edges)} accent="#3dd0e3" hint="Network edges" delay={0.05} />
      <Tile icon={<Activity size={19} />} label="Communities" value={String(communities)} accent="#a577ff" hint="Communities" delay={0.1} />
      <Tile icon={<ShieldAlert size={19} />} label="Clusters" value={String(clusters)} accent="#ff6b8b" hint="Coordinated clusters" delay={0.15} />
      <Tile icon={<TrendingUp size={19} />} label="Trends" value={String(trends)} accent="#ffb454" hint="Trending topics" delay={0.2} />
      <Tile icon={<Radio size={19} />} label="Sources" value={`${sources} / ${data.sources?.connectors.length ?? 0}`} accent="#34e0a1" hint="Live sources" delay={0.25} />
    </div>
  );
}
