"use client";

// Live Playground: paste a post link or a topic and watch the backend pipeline run stage by stage.
// Every card is driven by a real Server-Sent Event from POST /playground/run (lib/playground.ts);
// nothing here is staged or delayed on the client.

import { useCallback, useEffect, useRef, useState } from "react";
import { FlaskConical, Hash, Link2, Play, Radio, RotateCcw, Square, BarChart3, Clock, WifiOff } from "lucide-react";
import { GlassCard, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ConnectionLostError,
  getPlaygroundExamples,
  streamPlayground,
  type AggregateData,
  type DoneEvent,
  type Example,
  type PlaygroundEvent,
  type PlaygroundPost,
  type RunBody,
  type RunEvent,
} from "@/lib/playground";
import { StageCard, StatusIcon, type StageState } from "./StageCard";
import { AggregatePanel, PlatformDot, StageView, TopicFeed, postKey } from "./stageViews";

type Mode = "link" | "topic";

// Planned stage order, used only for the pending checklist; cards render in arrival order.
const PLANNED: Record<Mode, [string, string][]> = {
  link: [
    ["resolve", "Recognise link"],
    ["fetch", "Fetch post"],
    ["comments", "Collect audience reactions"],
    ["media", "Download media"],
    ["transcribe", "Speech → text"],
    ["visual", "Visual understanding"],
    ["language", "Language & script"],
    ["sentiment", "Sentiment, emotion & stance"],
    ["audience", "Audience reaction"],
    ["topics", "Topics, hashtags & keywords"],
    ["narrative", "Narrative, entities & claims"],
    ["network", "Interaction network & coordination"],
    ["context", "Cross-platform context"],
    ["audit", "Audit record"],
  ],
  topic: [
    ["resolve", "Plan sources"],
    ["collect", "Collect live posts"],
    ["topics", "Topics, hashtags & keywords"],
    ["network", "Interaction network & coordination"],
    ["narrative", "Conversation brief"],
    ["audit", "Audit record"],
  ],
};

// A stage that sends no event for this long is treated as stalled (the longest legitimate silence,
// a Gemini video call with model fallbacks, stays well under it).
const STALL_MS = 300_000;

const TOS_NOTE =
  "YouTube via public page (yt-dlp) · Instagram & X best-effort via public endpoints · Telegram public channels · public posts only";

function applyStageEvent(prev: Map<string, StageState>, e: Extract<PlaygroundEvent, { type: "stage" }>): Map<string, StageState> {
  const next = new Map(prev);
  const cur = next.get(e.id);
  if (e.status === "running") {
    next.set(e.id, {
      id: e.id,
      title: e.title,
      status: "running",
      progress: e.progress,
      message: e.message,
      model: e.model,
      elapsed_ms: e.elapsed_ms,
      output: null,
      live: null,
      startedAt: Date.now(),
    });
  } else if (e.status === "progress") {
    const base: StageState = cur ?? {
      id: e.id,
      title: e.title,
      status: "progress",
      progress: null,
      message: null,
      model: null,
      elapsed_ms: null,
      output: null,
      live: null,
      startedAt: Date.now(),
    };
    let live = base.live;
    if (e.output) {
      live = { ...(base.live ?? {}), ...e.output };
      // Whisper segments: prefer the server's accumulated transcript, else append the segment.
      if (typeof e.output.transcript !== "string" && typeof e.output.segment === "string") {
        const prior = typeof base.live?.transcript === "string" ? base.live.transcript : "";
        live.transcript = `${prior} ${e.output.segment}`.trim();
      }
    }
    next.set(e.id, {
      ...base,
      title: e.title || base.title,
      status: "progress",
      progress: e.progress ?? null,
      message: e.message ?? base.message ?? null,
      model: e.model ?? base.model,
      elapsed_ms: e.elapsed_ms ?? base.elapsed_ms,
      live,
    });
  } else {
    next.set(e.id, {
      id: e.id,
      title: e.title || cur?.title || e.id,
      status: e.status,
      progress: null,
      message: e.message,
      model: e.model,
      elapsed_ms: e.elapsed_ms,
      output: e.output,
      live: cur?.live ?? null,
      startedAt: cur?.startedAt ?? Date.now(),
    });
  }
  return next;
}

export function Playground({ onOpenAudit }: { onOpenAudit: () => void }) {
  const [mode, setMode] = useState<Mode>("link");
  const [url, setUrl] = useState("");
  const [topic, setTopic] = useState("");
  const [examples, setExamples] = useState<Example[] | null>(null);
  const [examplesError, setExamplesError] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [runMode, setRunMode] = useState<Mode>("link");
  const [meta, setMeta] = useState<RunEvent | null>(null);
  const [stages, setStages] = useState<Map<string, StageState>>(() => new Map());
  const [posts, setPosts] = useState<PlaygroundPost[]>([]);
  const [aggregate, setAggregate] = useState<AggregateData | null>(null);
  const [done, setDone] = useState<DoneEvent | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [stopped, setStopped] = useState(false);
  const [lost, setLost] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastRun = useRef<{ body: RunBody; as: Mode } | null>(null);
  const lastEventAt = useRef(0);

  useEffect(() => {
    const ctl = new AbortController();
    getPlaygroundExamples()
      .then((ex) => {
        if (!ctl.signal.aborted) setExamples(ex);
      })
      .catch((err: unknown) => {
        if (!ctl.signal.aborted) setExamplesError(err instanceof Error ? err.message : String(err));
      });
    return () => ctl.abort();
  }, []);

  // Abort any in-flight run when the page unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);

  const onEvent = useCallback((e: PlaygroundEvent) => {
    lastEventAt.current = Date.now();
    switch (e.type) {
      case "run":
        setMeta(e);
        break;
      case "stage":
        setStages((prev) => applyStageEvent(prev, e));
        break;
      case "post":
        setPosts((prev) => {
          const k = postKey(e.post);
          return prev.some((p) => postKey(p) === k) ? prev : [...prev, e.post];
        });
        break;
      case "aggregate":
        setAggregate(e.data);
        break;
      case "done":
        setDone(e);
        break;
      case "error":
        setErrors((prev) => [...prev, e.message]);
        break;
    }
  }, []);

  // Mark unfinished stages so nothing keeps spinning once the run can no longer finish.
  const endUnfinished = useCallback((message: string, status: "skipped" | "error") => {
    setStages((prev) => {
      const next = new Map(prev);
      for (const [id, s] of next) {
        if (s.status === "running" || s.status === "progress") {
          next.set(id, { ...s, status, progress: null, message });
        }
      }
      return next;
    });
  }, []);

  const connectionLost = useCallback(
    (message: string) => {
      setLost(message);
      endUnfinished("connection lost before this stage finished", "error");
    },
    [endUnfinished],
  );

  const start = useCallback(
    async (body: RunBody, as: Mode) => {
      abortRef.current?.abort();
      const ctl = new AbortController();
      abortRef.current = ctl;
      lastRun.current = { body, as };
      lastEventAt.current = Date.now();
      setLost(null);
      setRunMode(as);
      setMeta(null);
      setStages(new Map());
      setPosts([]);
      setAggregate(null);
      setDone(null);
      setErrors([]);
      setStopped(false);
      setRunning(true);
      try {
        await streamPlayground(body, onEvent, ctl.signal);
      } catch (err: unknown) {
        if (err instanceof ConnectionLostError) {
          if (abortRef.current === ctl) connectionLost(err.message);
        } else if (!ctl.signal.aborted) {
          setErrors((prev) => [...prev, err instanceof Error ? err.message : String(err)]);
        }
      } finally {
        if (abortRef.current === ctl) setRunning(false);
      }
    },
    [onEvent, connectionLost],
  );

  // Stall watchdog: keepalives prove the socket is open, not that the pipeline is progressing.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (Date.now() - lastEventAt.current < STALL_MS) return;
      const ctl = abortRef.current;
      abortRef.current = null;
      ctl?.abort();
      setRunning(false);
      connectionLost(`No update from the analysis pipeline for ${STALL_MS / 60_000} min, so the run was stopped.`);
    }, 5000);
    return () => clearInterval(t);
  }, [running, connectionLost]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setRunning(false);
    setStopped(true);
    endUnfinished("stopped by user before this stage finished", "skipped");
  }, [endUnfinished]);

  const retry = () => {
    if (running || !lastRun.current) return;
    void start(lastRun.current.body, lastRun.current.as);
  };

  const submit = () => {
    if (running) return;
    if (mode === "link" && url.trim()) void start({ mode: "link", url: url.trim() }, "link");
    if (mode === "topic" && topic.trim()) void start({ mode: "topic", topic: topic.trim() }, "topic");
  };

  const runExample = (ex: Example) => {
    if (running) return;
    setMode("link");
    setUrl(ex.url);
    void start({ mode: "example", example_id: ex.id }, "link");
  };

  const list = Array.from(stages.values());
  const finished = list.filter((s) => s.status === "done" || s.status === "skipped" || s.status === "error").length;
  const planned = PLANNED[runMode];
  const checklist: StageState[] = [
    ...list,
    ...planned
      .filter(([id]) => !stages.has(id))
      .map(([id, title]) => ({ id, title, status: "pending" as const, progress: null, message: null, model: null, elapsed_ms: null, output: null, live: null, startedAt: 0 })),
  ];
  const hasRun = running || meta != null || list.length > 0 || errors.length > 0 || lost != null;

  return (
    <div className="space-y-5" data-testid="playground">
      <GlassCard>
        <CardHeader
          title="Analyse a post or a topic, live"
          subtitle="Every stage below is a real backend step streamed as it completes: fetch, Whisper, vision, sentiment, topics, network, audit."
          icon={<FlaskConical size={17} />}
        />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="chip inline-flex rounded-full p-1">
              {(
                [
                  ["link", "Link", Link2],
                  ["topic", "Topic", Hash],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition",
                    mode === k ? "bg-[color:var(--panel-2)] text-[color:var(--fg)] ring-1 ring-[color:var(--line)]" : "text-[color:var(--muted)] hover:text-[color:var(--fg)]",
                  )}
                >
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>
            <form
              className="flex min-w-[260px] flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <input
                value={mode === "link" ? url : topic}
                onChange={(e) => (mode === "link" ? setUrl(e.target.value) : setTopic(e.target.value))}
                placeholder={mode === "link" ? "Paste a YouTube, Instagram, X or Telegram post link" : "Topic or #hashtag"}
                className="h-9 flex-1 rounded-full border border-[color:var(--line)] bg-[color:var(--panel)] px-4 text-sm text-[color:var(--fg)] outline-none placeholder:text-[color:var(--muted)] focus:border-[color:var(--accent)]/60"
                aria-label={mode === "link" ? "Post link" : "Topic"}
              />
              {running ? (
                <Button type="button" variant="glass" onClick={stop}>
                  <Square size={14} /> Stop
                </Button>
              ) : (
                <Button type="submit" variant="accent" disabled={mode === "link" ? !url.trim() : topic.trim().length < 2}>
                  <Play size={14} /> Run
                </Button>
              )}
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[color:var(--muted)]">One-click examples:</span>
            {examples?.map((ex) => (
              <button
                key={ex.id}
                type="button"
                data-testid={`example-${ex.id}`}
                disabled={running}
                onClick={() => runExample(ex)}
                className="chip inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-[color:var(--fg)] transition hover:ring-1 hover:ring-[color:var(--accent)]/40 disabled:opacity-50"
              >
                <PlatformDot platform={ex.platform} size={18} />
                {ex.label}
                {ex.cached ? <Badge tone="amber">cached source</Badge> : <Badge>live</Badge>}
              </button>
            ))}
            {examples && examples.length === 0 && <span className="text-[11px] text-[color:var(--muted)]">no examples configured</span>}
            {examplesError && <span className="text-[11px] text-[color:var(--rose)]">examples unavailable ({examplesError})</span>}
          </div>

          <p className="text-[11px] text-[color:var(--muted)]">{TOS_NOTE}</p>
        </CardBody>
      </GlassCard>

      {lost && (
        <div
          data-testid="connection-lost"
          className="glass flex flex-wrap items-center gap-3 border-[color:var(--rose)]/30 p-3 text-sm text-[color:var(--rose)]"
        >
          <WifiOff size={16} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="font-semibold">Connection lost / API restarted.</span> {lost}
          </span>
          <Button type="button" variant="glass" onClick={retry} disabled={running}>
            <RotateCcw size={14} /> Retry
          </Button>
        </div>
      )}

      {errors.map((msg, i) => (
        <div key={`err-${i}`} data-testid="run-error" className="glass border-[color:var(--rose)]/30 p-3 text-sm text-[color:var(--rose)]">
          {msg}
        </div>
      ))}

      {hasRun && (
        <div className="grid gap-5 xl:grid-cols-3">
          <div className="space-y-3 xl:col-span-2" data-testid="stage-list">
            {list.map((s, i) => (
              <StageCard key={s.id} stage={s} index={i}>
                <StageView stage={s} onOpenAudit={onOpenAudit} />
              </StageCard>
            ))}
            {running && list.length === 0 && (
              <GlassCard className="p-4 text-sm text-[color:var(--muted)]">Connecting to the analysis pipeline…</GlassCard>
            )}
          </div>

          <div className="space-y-5">
            <GlassCard>
              <CardHeader
                title="Run"
                subtitle={meta ? `run ${meta.run_id} · ${meta.mode} mode` : "starting…"}
                icon={<Clock size={17} />}
                action={
                  <Badge
                    tone={done ? "emerald" : lost ? "rose" : stopped ? "amber" : running ? "accent" : errors.length ? "rose" : "neutral"}
                    data-testid="run-status"
                  >
                    {done ? "done" : lost ? "connection lost" : stopped ? "stopped" : running ? "running" : errors.length ? "failed" : "idle"}
                  </Badge>
                }
              />
              <CardBody className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {meta?.cached && <Badge tone="amber">cached source</Badge>}
                  <Badge>
                    {finished}/{Math.max(planned.length, list.length)} stages
                  </Badge>
                  {done?.elapsed_ms != null && <Badge tone="accent">{(done.elapsed_ms / 1000).toFixed(1)} s total</Badge>}
                  {done?.audit_seq != null && <Badge tone="violet">audit #{done.audit_seq}</Badge>}
                </div>
                <div className="space-y-1">
                  {checklist.map((s) => (
                    <div key={`chk-${s.id}`} className="flex items-center gap-2 text-xs">
                      <StatusIcon status={s.status} size={14} />
                      <span className={s.status === "pending" ? "text-[color:var(--muted)]" : "text-[color:var(--fg)]"}>{s.title}</span>
                      {s.elapsed_ms != null && s.status !== "running" && s.status !== "progress" && (
                        <span className="ml-auto tabular-nums text-[color:var(--muted)]">{(s.elapsed_ms / 1000).toFixed(1)} s</span>
                      )}
                    </div>
                  ))}
                </div>
              </CardBody>
            </GlassCard>

            {runMode === "topic" && (
              <>
                <GlassCard>
                  <CardHeader title="Conversation so far" subtitle="Updates as posts arrive" icon={<BarChart3 size={17} />} />
                  <CardBody>{aggregate ? <AggregatePanel data={aggregate} /> : <div className="text-xs text-[color:var(--muted)]">waiting for the first posts…</div>}</CardBody>
                </GlassCard>
                <GlassCard>
                  <CardHeader title="Live feed" subtitle={`${posts.length} posts`} icon={<Radio size={17} />} />
                  <CardBody className="max-h-[70vh] overflow-y-auto">
                    <TopicFeed posts={posts} />
                  </CardBody>
                </GlassCard>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
