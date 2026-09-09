"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  getClusters,
  getCollectorHealth,
  getDemographics,
  getGraph,
  getInfluencers,
  getPosts,
  getSentiment,
  getTimeline,
  getTrends,
  runSentiment,
  type ClustersResponse,
  type CollectorHealthResponse,
  type DemographicsResponse,
  type GraphResponse,
  type InfluencersResponse,
  type PostPage,
  type Scope,
  type SentimentTimeseries,
  type TimelineResponse,
  type TrendsResponse,
} from "@/lib/api";

export interface DashboardData {
  sentiment: SentimentTimeseries | null;
  trends: TrendsResponse | null;
  graph: GraphResponse | null;
  influencers: InfluencersResponse | null;
  clusters: ClustersResponse | null;
  timeline: TimelineResponse | null;
  demographics: DemographicsResponse | null;
  posts: PostPage | null;
  sources: CollectorHealthResponse | null;
}

interface Ctx {
  data: DashboardData;
  loading: boolean;
  error: string | null;
  lastRun: Date | null;
  scope: Scope;
  setScope: (s: Scope) => void;
  refresh: () => Promise<void>;
}

const EMPTY: DashboardData = {
  sentiment: null,
  trends: null,
  graph: null,
  influencers: null,
  clusters: null,
  timeline: null,
  demographics: null,
  posts: null,
  sources: null,
};

const DashboardContext = createContext<Ctx | null>(null);

function matchesKeywords(text: string | null, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  if (!text) return false;
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k.toLowerCase()));
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<Date | null>(null);
  const [scope, setScopeState] = useState<Scope>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await runSentiment().catch(() => {}); // ensure posts are scored
      const settle = <T,>(p: Promise<T>) => p.catch(() => null);
      const [
        sentiment,
        trends,
        graph,
        influencers,
        clusters,
        timeline,
        demographics,
        posts,
        sources,
      ] = await Promise.all([
        settle(getSentiment("hour", scope)),
        settle(getTrends("hour", scope)),
        settle(getGraph(scope)),
        settle(getInfluencers(12, scope)),
        settle(getClusters(scope)),
        settle(getTimeline(undefined, scope)),
        settle(getDemographics(scope)),
        settle(getPosts(60)),
        settle(getCollectorHealth()),
      ]);

      // Posts have no server-side keyword scope, so filter client-side to stay consistent.
      const kws = scope.keywords ?? [];
      const scopedPosts =
        posts && kws.length
          ? { ...posts, items: posts.items.filter((p) => matchesKeywords(p.text, kws)) }
          : posts;

      setData({
        sentiment,
        trends,
        graph,
        influencers,
        clusters,
        timeline,
        demographics,
        posts: scopedPosts,
        sources,
      });
      setLastRun(new Date());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  const setScope = useCallback((s: Scope) => setScopeState(s), []);

  return (
    <DashboardContext.Provider value={{ data, loading, error, lastRun, scope, setScope, refresh }}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): Ctx {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within DataProvider");
  return ctx;
}
