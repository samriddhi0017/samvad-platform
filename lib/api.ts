// API client for the SAMVAD backend. A fully generated OpenAPI client replaces this in a later
// phase (docs/02-frontend.md §4); for now these are hand-written typed fetchers.

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function postJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// ---- Analysis scope (drives every analysis endpoint) ----

export interface Scope {
  keywords?: string[];
  languages?: string[];
  timeFrom?: string; // ISO 8601
  timeTo?: string; // ISO 8601
}

function qs(params: [string, string | undefined][]): string {
  const parts: string[] = [];
  for (const [k, v] of params) {
    if (v != null && v !== "") parts.push(`${k}=${encodeURIComponent(v)}`);
  }
  return parts.join("&");
}

function scopeParams(scope?: Scope): [string, string | undefined][] {
  const p: [string, string | undefined][] = [];
  for (const kw of scope?.keywords ?? []) p.push(["keywords", kw]);
  for (const lang of scope?.languages ?? []) p.push(["languages", lang]);
  if (scope?.timeFrom) p.push(["time_from", scope.timeFrom]);
  if (scope?.timeTo) p.push(["time_to", scope.timeTo]);
  return p;
}

// ---- Types (mirror backend Pydantic schemas) ----

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  environment: string;
}

export interface SentimentPoint {
  bucket: string;
  avg_polarity: number;
  count: number;
  emotions: Record<string, number>;
}
export interface SentimentTimeseries {
  interval: string;
  points: SentimentPoint[];
}

export interface TrendTopic {
  topic_key: string;
  label: string;
  keywords: string[];
  total_volume: number;
  forecast: number;
  is_rising: boolean;
  series: { bucket: string; volume: number; velocity: number; is_bursting: boolean }[];
}
export interface TrendsResponse {
  interval: string;
  topics: TrendTopic[];
}

export interface Influencer {
  account_uid: string;
  pagerank: number;
  betweenness: number;
  eigenvector: number;
  community: number;
  post_count: number;
}
export interface InfluencersResponse {
  influencers: Influencer[];
}

export interface ClusterSummary {
  cluster_id: string;
  size: number;
  coordination_score: number;
  confidence: number;
  synchrony: number;
  content_similarity: number;
  avg_bot_score: number;
  verdict: string;
  /** Posts per platform in the cluster. */
  platforms?: Record<string, number>;
  /** Every post is from the seeded synthetic `demo` scenario (not real accounts). */
  synthetic?: boolean;
}
export interface ClustersResponse {
  clusters: ClusterSummary[];
  note: string;
}

export interface TimelineEvent {
  ts: string;
  post_uid: string;
  account_uid: string;
  text: string;
  hashtags: string[];
  in_cluster: boolean;
  platform: string;
}
export interface PlatformOrigin {
  platform: string;
  ts: string;
  post_uid: string;
  account_uid: string;
  text: string;
}
export interface TimelineFrame {
  ts: string;
  active_accounts: string[];
  active_edges: [string, string][];
  cumulative_posts: number;
}
export interface TimelineResponse {
  events: TimelineEvent[];
  cluster_account_uids: string[];
  origins: PlatformOrigin[];
  frame: TimelineFrame | null;
}

export interface DemographicBucket {
  dimension: string;
  bucket: string;
  share: number;
  confidence: number;
  cohort: number;
}
export interface DemographicsResponse {
  scope_id: string;
  cohort_size: number;
  suppressed: boolean;
  buckets: DemographicBucket[];
  note: string;
}

// ---- Endpoints ----

export const getHealth = () => getJSON<HealthResponse>("/health");
export const runSentiment = () => postJSON<{ scored: number }>("/sentiment/analyze");
export const getSentiment = (interval = "hour", scope?: Scope) =>
  getJSON<SentimentTimeseries>(`/sentiment/timeseries?${qs([["interval", interval], ...scopeParams(scope)])}`);
export const getTrends = (interval = "hour", scope?: Scope) =>
  getJSON<TrendsResponse>(`/trends?${qs([["interval", interval], ...scopeParams(scope)])}`);
export const getInfluencers = (limit = 10, scope?: Scope) =>
  getJSON<InfluencersResponse>(`/influencers?${qs([["limit", String(limit)], ...scopeParams(scope)])}`);
export const getClusters = (scope?: Scope) =>
  getJSON<ClustersResponse>(`/clusters?${qs(scopeParams(scope))}`);
export const getTimeline = (asOf?: string, scope?: Scope) =>
  getJSON<TimelineResponse>(`/timeline?${qs([["as_of", asOf], ...scopeParams(scope)])}`);
export const getDemographics = (scope?: Scope) =>
  getJSON<DemographicsResponse>(`/demographics?${qs(scopeParams(scope))}`);

// ---- Cluster drill-down (members + near-duplicate evidence) ----

export interface ClusterEvidence {
  near_duplicate_examples: string[];
  synchrony_window_seconds: number;
  shared_hashtags: string[];
}
export interface ClusterDetail extends ClusterSummary {
  account_uids: string[];
  post_uids: string[];
  evidence: ClusterEvidence;
}
export const getClusterDetail = (id: string, scope?: Scope) =>
  getJSON<ClusterDetail>(`/clusters/${encodeURIComponent(id)}?${qs(scopeParams(scope))}`);

export interface AgentStep {
  kind: "plan" | "tool" | "synthesize" | "chat";
  label: string;
  tool: string | null;
  detail: string | null;
  /** Streamed runs only: ms since the question reached the API when this step was recorded. */
  elapsed_ms?: number;
}
/** Which posts an answer covers: the question's topic, the previous topic, the dashboard scope, or all. */
export interface AgentScope {
  keywords: string[];
  source: "question" | "previous" | "dashboard" | "all";
  matching_posts: number;
}
export interface AgentResponse {
  question: string;
  answer: string;
  tools_used: string[];
  evidence: { tool: string; data: Record<string, unknown> }[];
  steps: AgentStep[];
  note: string;
  scope?: AgentScope | null;
}
/**
 * Ask SAMVAD. `scope` is the dashboard scope; `contextKeywords` is the previous question's topic,
 * so a follow-up like "who started this narrative?" stays on it.
 */
export async function askAgent(
  question: string,
  scope?: Scope,
  contextKeywords: string[] = [],
): Promise<AgentResponse> {
  const res = await fetch(`${API_BASE_URL}/agent/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      question,
      keywords: scope?.keywords ?? [],
      languages: scope?.languages ?? [],
      time_from: scope?.timeFrom ?? null,
      time_to: scope?.timeTo ?? null,
      context_keywords: contextKeywords,
    }),
  });
  if (!res.ok) throw new Error(`agent query failed: ${res.status}`);
  return res.json() as Promise<AgentResponse>;
}

/**
 * Ask SAMVAD with the live trace: POST /agent/query/stream sends each step the moment the agent
 * records it (Server-Sent Events), then the final answer. `onStep` runs once per real step.
 */
export async function askAgentStream(
  question: string,
  scope: Scope | undefined,
  contextKeywords: string[],
  onStep: (step: AgentStep) => void,
  signal?: AbortSignal,
): Promise<AgentResponse & { elapsed_ms: number }> {
  const res = await fetch(`${API_BASE_URL}/agent/query/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    cache: "no-store",
    signal,
    body: JSON.stringify({
      question,
      keywords: scope?.keywords ?? [],
      languages: scope?.languages ?? [],
      time_from: scope?.timeFrom ?? null,
      time_to: scope?.timeTo ?? null,
      context_keywords: contextKeywords,
    }),
  });
  if (!res.ok || !res.body) throw new Error(`agent query failed: ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const handle = (block: string): (AgentResponse & { elapsed_ms: number }) | null => {
    const data = block
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(l.startsWith("data: ") ? 6 : 5))
      .join("\n");
    if (!data) return null;
    const e = JSON.parse(data) as
      | { type: "step"; step: AgentStep; elapsed_ms: number }
      | { type: "answer"; response: AgentResponse; elapsed_ms: number }
      | { type: "error"; message: string };
    if (e.type === "step") onStep({ ...e.step, elapsed_ms: e.elapsed_ms });
    else if (e.type === "error") throw new Error(e.message);
    else return { ...e.response, elapsed_ms: e.elapsed_ms };
    return null;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let cut = buffer.indexOf("\n\n");
    while (cut !== -1) {
      const final = handle(buffer.slice(0, cut));
      buffer = buffer.slice(cut + 2);
      if (final) return final;
      cut = buffer.indexOf("\n\n");
    }
  }
  const final = handle(buffer + decoder.decode());
  if (final) return final;
  throw new Error("the answer stream ended early (the API may have restarted)");
}

// ---- Influence graph (real nodes + edges) ----

export interface GraphNode {
  account_uid: string;
  post_count: number;
  community: number;
  pagerank: number;
}
export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  kind: string;
}
export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  node_count: number;
  edge_count: number;
  community_count: number;
}
export const getGraph = (scope?: Scope) =>
  getJSON<GraphResponse>(`/graph?${qs(scopeParams(scope))}`);

// ---- Posts feed (collected posts, plus the labelled synthetic `demo` set) ----

export interface Post {
  post_uid: string;
  platform: string;
  account_uid: string | null;
  created_at: string;
  lang: string | null;
  content_type: string | null;
  text: string | null;
  engagement: Record<string, number> | null;
  entities: Record<string, unknown> | null;
  media_understanding: {
    transcript: string | null;
    ocr_text: string | null;
    vlm_summary: string | null;
  } | null;
  source_url: string | null;
}
export interface PostPage {
  items: Post[];
  total: number;
  /** Stored posts per platform (unfiltered). */
  by_platform?: Record<string, number>;
}
export const getPosts = (limit = 40, platform?: string) =>
  getJSON<PostPage>(`/posts?limit=${limit}${platform ? `&platform=${platform}` : ""}`);

// ---- Audit log (hash-chained, tamper-evident) ----

export interface AuditRow {
  seq: number;
  ts: string;
  actor: string | null;
  action: string | null;
  detail: Record<string, unknown> | null;
  prev_hash: string | null;
  row_hash: string | null;
}
export interface AuditPage {
  rows: AuditRow[];
  total: number;
}
export interface VerifyResponse {
  ok: boolean;
  checked: number;
  broken_seq: number | null;
}
export const getAudit = (limit = 25) => getJSON<AuditPage>(`/audit?limit=${limit}`);
export const verifyAudit = () => getJSON<VerifyResponse>("/audit/verify");

// ---- Collector / source health ----

export interface CollectorHealth {
  platform: string;
  available: boolean;
  detail: string | null;
  /** ready | needs_key | unreachable (scraper bridge down) | synthetic (the demo generator). */
  status?: "ready" | "needs_key" | "unreachable" | "synthetic";
}
export interface CollectorHealthResponse {
  connectors: CollectorHealth[];
  queue_depths: Record<string, number>;
  scraper?: {
    enabled: boolean;
    reachable?: boolean;
    sessions?: Record<string, boolean>;
    detail?: string;
  } | null;
}
export const getCollectorHealth = () =>
  getJSON<CollectorHealthResponse>("/collectors/health");
