"use client";

import { useMemo, useState } from "react";
import { Sidebar, type ViewKey } from "@/components/shell/Sidebar";
import { useDashboard } from "@/components/DataProvider";
import ApiStatus from "@/components/ApiStatus";
import AskSamvad from "@/components/AskSamvad";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ScopeBar } from "@/components/shell/ScopeBar";
import { ClusterDetailModal } from "@/components/viz/ClusterDetailModal";
import { GlassCard, CardHeader, CardBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton, EmptyState } from "@/components/ui/skeleton";
import { KpiTiles } from "@/components/viz/KpiTiles";
import { SentimentChart } from "@/components/viz/SentimentChart";
import { TrendsPanel } from "@/components/viz/TrendsPanel";
import { InfluenceGraph } from "@/components/viz/InfluenceGraph";
import { InfluencersTable } from "@/components/viz/InfluencersTable";
import { CoordinationPanel } from "@/components/viz/CoordinationPanel";
import { DemographicsPanel } from "@/components/viz/DemographicsPanel";
import { LiveFeed } from "@/components/viz/LiveFeed";
import { AuditLog } from "@/components/viz/AuditLog";
import { TimelineReplay, computeFrame } from "@/components/viz/TimelineReplay";
import { communityColor } from "@/lib/utils";
import {
  Activity,
  BarChart3,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users2,
  Radio,
  Clock,
} from "lucide-react";

const TITLES: Record<ViewKey, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "Fused intelligence across sentiment, trends, influence and coordination." },
  network: { title: "Influence Network", subtitle: "Real accounts as nodes, interactions as edges. Coordinated clusters ringed in red." },
  coordination: { title: "Coordination Detection", subtitle: "Clusters flagged by synchrony, near-duplicate content and bot signals — with confidence." },
  trends: { title: "Trends & Sentiment", subtitle: "How the conversation feels and what is rising over time." },
  demographics: { title: "Demographics", subtitle: "Aggregate, anonymized cohort profile — never individual." },
  feed: { title: "Live Feed", subtitle: "Posts collected from real accounts across connected platforms." },
  ask: { title: "Ask SAMVAD", subtitle: "Query the data in plain language. Read-only and audited." },
  audit: { title: "Audit Log", subtitle: "Every query recorded in a tamper-evident hash chain." },
};

export function Dashboard() {
  const { data, loading, error, lastRun, refresh } = useDashboard();
  const [view, setView] = useState<ViewKey>("overview");
  const [scrub, setScrub] = useState(1);
  const [cluster, setCluster] = useState<string | null>(null);

  const clusterUids = useMemo(
    () => new Set(data.timeline?.cluster_account_uids ?? []),
    [data.timeline]
  );
  const frame = data.timeline ? computeFrame(data.timeline, scrub) : null;
  const activeUids = scrub < 1 && frame ? frame.activeUids : null;

  const meta = TITLES[view];

  return (
    <div className="flex min-h-screen">
      <Sidebar view={view} setView={setView} />

      <main className="min-w-0 flex-1 px-6 py-6 lg:px-8">
        {/* Topbar */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight grad-text">{meta.title}</h1>
            <p className="mt-1 max-w-2xl text-sm text-[color:var(--muted)]">{meta.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <ApiStatus />
            {lastRun && (
              <span className="chip hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-[color:var(--muted)] sm:inline-flex">
                <Clock size={12} /> {lastRun.toLocaleTimeString("en-GB")}
              </span>
            )}
            <Button variant="accent" onClick={() => refresh()} disabled={loading}>
              <RefreshCw size={15} className={loading ? "spin-slow" : ""} />
              {loading ? "Analyzing…" : "Run analysis"}
            </Button>
          </div>
        </header>

        <div className="mb-5">
          <ScopeBar />
        </div>

        {error && (
          <div className="glass mb-4 border-[color:var(--rose)]/30 p-3 text-sm text-[color:var(--rose)]">{error}</div>
        )}

        <div key={view} className="animate-fade-up space-y-5">
          {view === "overview" && <Overview data={data} loading={loading} clusterUids={clusterUids} onSelectCluster={setCluster} />}
          {view === "network" && (
            <NetworkView data={data} clusterUids={clusterUids} activeUids={activeUids} scrub={scrub} setScrub={setScrub} />
          )}
          {view === "coordination" && <CoordinationView data={data} clusterUids={clusterUids} onSelectCluster={setCluster} />}
          {view === "trends" && <TrendsView data={data} />}
          {view === "demographics" && <DemographicsView data={data} />}
          {view === "feed" && <FeedView data={data} />}
          {view === "ask" && <AskView />}
          {view === "audit" && (
            <GlassCard>
              <CardHeader title="Audit Log" subtitle="Tamper-evident, hash-chained" icon={<ShieldAlert size={17} />} />
              <CardBody><AuditLog /></CardBody>
            </GlassCard>
          )}
        </div>

        <footer className="mt-10 flex items-center justify-between text-[11px] text-[color:var(--muted)]">
          <span>SAMVAD · Understand the conversation. Expose the coordination.</span>
          <span className="hidden sm:inline">Prototype · demographics shown as anonymized aggregates</span>
        </footer>
      </main>

      {cluster && <ClusterDetailModal id={cluster} onClose={() => setCluster(null)} />}
    </div>
  );
}

/* ---------------- Screens ---------------- */

type D = ReturnType<typeof useDashboard>["data"];

function Loading({ h = "h-56" }: { h?: string }) {
  return <Skeleton className={`w-full ${h}`} />;
}

function Overview({
  data,
  loading,
  clusterUids,
  onSelectCluster,
}: {
  data: D;
  loading: boolean;
  clusterUids: Set<string>;
  onSelectCluster: (id: string) => void;
}) {
  return (
    <>
      <KpiTiles data={data} />
      <AskSamvad compact />

      <div className="grid gap-5 xl:grid-cols-3">
        <GlassCard className="xl:col-span-2">
          <CardHeader title="Influence network" subtitle="Nodes sized by PageRank · colored by community" icon={<Share2 size={17} />} />
          <CardBody className="pt-0">
            {loading && !data.graph ? <Loading h="h-80" /> : data.graph ? (
              <InfluenceGraph nodes={data.graph.nodes} edges={data.graph.edges} clusterUids={clusterUids} />
            ) : <EmptyState />}
          </CardBody>
        </GlassCard>

        <GlassCard>
          <CardHeader title="Trending topics" subtitle="Rising & bursting keywords" icon={<TrendingUp size={17} />} />
          <CardBody>
            {loading && !data.trends ? <Loading /> : data.trends && data.trends.topics.length ? (
              <TrendsPanel data={data.trends} />
            ) : <EmptyState />}
          </CardBody>
        </GlassCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <GlassCard>
          <CardHeader title="Sentiment over time" subtitle="Polarity & volume" icon={<BarChart3 size={17} />} />
          <CardBody>
            {loading && !data.sentiment ? <Loading /> : data.sentiment && data.sentiment.points.length ? (
              <SentimentChart data={data.sentiment} />
            ) : <EmptyState />}
          </CardBody>
        </GlassCard>

        <GlassCard>
          <CardHeader title="Coordinated clusters" subtitle="Multi-signal, human-in-the-loop" icon={<ShieldAlert size={17} />} />
          <CardBody>
            {loading && !data.clusters ? <Loading /> : data.clusters ? (
              <CoordinationPanel data={data.clusters} onSelect={onSelectCluster} />
            ) : <EmptyState />}
          </CardBody>
        </GlassCard>
      </div>
    </>
  );
}

function CommunityLegend({ data }: { data: D }) {
  const comms = Array.from(new Set((data.graph?.nodes ?? []).map((n) => n.community))).filter((c) => c >= 0).sort((a, b) => a - b);
  if (comms.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {comms.map((c) => (
        <span key={c} className="chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-[color:var(--muted)]">
          <span className="h-2 w-2 rounded-full" style={{ background: communityColor(c) }} /> Community {c}
        </span>
      ))}
      <span className="chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-[color:var(--muted)]">
        <span className="h-2 w-2 rounded-full ring-1 ring-[color:var(--rose)]" style={{ background: "transparent" }} /> coordinated
      </span>
    </div>
  );
}

function NetworkView({
  data,
  clusterUids,
  activeUids,
  scrub,
  setScrub,
}: {
  data: D;
  clusterUids: Set<string>;
  activeUids: Set<string> | null;
  scrub: number;
  setScrub: (v: number) => void;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <GlassCard className="xl:col-span-2">
        <CardHeader
          title="Influence network"
          subtitle="Hover a node to trace its connections"
          icon={<Share2 size={17} />}
          action={data.graph ? <span className="chip rounded-full px-2.5 py-1 text-[11px] text-[color:var(--muted)]">{data.graph.node_count} accounts · {data.graph.edge_count} edges</span> : null}
        />
        <CardBody className="pt-1">
          {data.graph ? (
            <>
              <InfluenceGraph nodes={data.graph.nodes} edges={data.graph.edges} clusterUids={clusterUids} activeUids={activeUids} />
              <div className="mt-3"><CommunityLegend data={data} /></div>
            </>
          ) : <EmptyState />}
        </CardBody>
      </GlassCard>

      <div className="space-y-5">
        <GlassCard>
          <CardHeader title="Timeline replay" subtitle="Watch the narrative spread" icon={<Activity size={17} />} />
          <CardBody>
            {data.timeline && data.timeline.events.length ? (
              <TimelineReplay timeline={data.timeline} scrub={scrub} onScrub={setScrub} />
            ) : <EmptyState label="No timeline events in scope" />}
          </CardBody>
        </GlassCard>

        <GlassCard>
          <CardHeader title="Top influencers" subtitle="Ranked by PageRank" icon={<Users2 size={17} />} />
          <CardBody>
            {data.influencers ? <InfluencersTable influencers={data.influencers.influencers} /> : <EmptyState />}
          </CardBody>
        </GlassCard>
      </div>
    </div>
  );
}

function CoordinationView({
  data,
  clusterUids,
  onSelectCluster,
}: {
  data: D;
  clusterUids: Set<string>;
  onSelectCluster: (id: string) => void;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <GlassCard>
        <CardHeader title="Detected clusters" subtitle="Click a cluster for evidence" icon={<ShieldAlert size={17} />} />
        <CardBody>{data.clusters ? <CoordinationPanel data={data.clusters} onSelect={onSelectCluster} /> : <EmptyState />}</CardBody>
      </GlassCard>
      <GlassCard>
        <CardHeader title="Cluster on the network" subtitle="Ringed accounts are coordinated" icon={<Share2 size={17} />} />
        <CardBody className="pt-1">
          {data.graph ? (
            <InfluenceGraph nodes={data.graph.nodes} edges={data.graph.edges} clusterUids={clusterUids} activeUids={clusterUids.size ? clusterUids : null} />
          ) : <EmptyState />}
        </CardBody>
      </GlassCard>
    </div>
  );
}

function TrendsView({ data }: { data: D }) {
  const emotions = useMemo(() => {
    const agg: Record<string, number> = {};
    for (const p of data.sentiment?.points ?? []) {
      for (const [k, v] of Object.entries(p.emotions ?? {})) agg[k] = (agg[k] ?? 0) + v;
    }
    const total = Object.values(agg).reduce((a, b) => a + b, 0) || 1;
    return Object.entries(agg).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, share: v / total }));
  }, [data.sentiment]);

  return (
    <div className="space-y-5">
      <GlassCard>
        <CardHeader title="Sentiment over time" subtitle="Polarity line with volume bars" icon={<BarChart3 size={17} />} />
        <CardBody>{data.sentiment && data.sentiment.points.length ? <SentimentChart data={data.sentiment} /> : <EmptyState />}</CardBody>
      </GlassCard>
      <div className="grid gap-5 xl:grid-cols-2">
        <GlassCard>
          <CardHeader title="Trending topics" subtitle="Detected & predicted" icon={<TrendingUp size={17} />} />
          <CardBody>{data.trends && data.trends.topics.length ? <TrendsPanel data={data.trends} /> : <EmptyState />}</CardBody>
        </GlassCard>
        <GlassCard>
          <CardHeader title="Emotion mix" subtitle="Aggregate across scope" icon={<Sparkles size={17} />} />
          <CardBody>
            {emotions.length ? (
              <div className="space-y-2.5">
                {emotions.map((e, i) => (
                  <div key={e.k}>
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-[color:var(--fg)]">{e.k}</span>
                      <span className="tabular-nums text-[color:var(--muted)]">{(e.share * 100).toFixed(0)}%</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[color:var(--track)]">
                      <div className="h-full rounded-full" style={{ width: `${e.share * 100}%`, background: `linear-gradient(90deg, ${communityColor(i)}, ${communityColor(i + 3)})` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState label="No emotion signal yet" />}
          </CardBody>
        </GlassCard>
      </div>
    </div>
  );
}

function DemographicsView({ data }: { data: D }) {
  return (
    <GlassCard>
      <CardHeader title="Aggregate demographics" subtitle="Anonymized · confidence-banded · small cohorts suppressed" icon={<Users2 size={17} />} />
      <CardBody>{data.demographics ? <DemographicsPanel data={data.demographics} /> : <EmptyState />}</CardBody>
    </GlassCard>
  );
}

function FeedView({ data }: { data: D }) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <GlassCard className="xl:col-span-2">
        <CardHeader title="Collected posts" subtitle={`${data.posts?.total ?? 0} posts from real accounts`} icon={<Radio size={17} />} />
        <CardBody className="max-h-[70vh] overflow-y-auto">
          {data.posts ? <LiveFeed posts={data.posts.items} /> : <EmptyState />}
        </CardBody>
      </GlassCard>
      <GlassCard>
        <CardHeader title="Source health" subtitle="Connector status" icon={<Activity size={17} />} />
        <CardBody>
          {data.sources ? (
            <div className="space-y-1.5">
              {data.sources.connectors.map((c) => (
                <div key={c.platform} className="flex items-center justify-between rounded-lg bg-[color:var(--panel)] px-3 py-2 ring-1 ring-[color:var(--line)]">
                  <span className="text-sm capitalize text-[color:var(--fg)]">{c.platform}</span>
                  <span className={`inline-flex items-center gap-1.5 text-xs ${c.available ? "text-[color:var(--emerald)]" : "text-[color:var(--muted)]"}`}>
                    <span className="h-2 w-2 rounded-full" style={{ background: c.available ? "var(--emerald)" : "#66708c" }} />
                    {c.available ? "ready" : "needs key"}
                  </span>
                </div>
              ))}
            </div>
          ) : <EmptyState />}
        </CardBody>
      </GlassCard>
    </div>
  );
}

function AskView() {
  return (
    <GlassCard>
      <CardHeader title="Ask SAMVAD" subtitle="Plain-language queries over your scoped data" icon={<Sparkles size={17} />} />
      <CardBody><AskSamvad /></CardBody>
    </GlassCard>
  );
}
