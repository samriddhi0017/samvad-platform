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

// Same rule as the API scope (backend/app/services/scope.py): the keyword must start a word.
function matchesKeywords(text: string | null, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  if (!text) return false;
  return keywords.some((k) => {
    const esc = k.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${esc}`, "i").test(text);
  });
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
    const settle = <T,>(p: Promise<T>) => p.catch(() => null);

    // Slow/optional work runs in the BACKGROUND so it never blocks the dashboard render:
    //  - runSentiment() may call the external LLM for ambiguous/code-mixed posts (slow/possibly stalls)
    //  - getTrends() runs BERTopic topic-modeling over the whole corpus (~tens of seconds, uncached)
    // Each fills its panel in when ready instead of holding the whole page on "Analyzing…".
    runSentiment().catch(() => {});
    settle(getTrends("hour", scope)).then((trends) => {
      if (trends) setData((prev) => ({ ...prev, trends }));
    });

    try {
      // Fast panels (all sub-second) — render these immediately.
      const [
        sentiment,
        graph,
        influencers,
        clusters,
        timeline,
        demographics,
        posts,
        sources,
      ] = await Promise.all([
        // Daily buckets: hourly buckets over months of data are too sparse/noisy to read.
        settle(getSentiment("day", scope)),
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

      setData((prev) => ({
        ...prev,
        sentiment,
        graph,
        influencers,
        clusters,
        timeline,
        demographics,
        posts: scopedPosts,
        sources,
      }));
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
