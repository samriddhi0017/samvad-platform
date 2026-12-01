"use client";

// One renderer per pipeline stage id (plan.md "Pipeline stages"). Every renderer shows the stage's
// real output exactly as the backend streamed it; unknown stages fall back to a compact JSON view.

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RadialGauge } from "@/components/ui/RadialGauge";
import { InfluenceGraph } from "@/components/viz/InfluenceGraph";
import type { GraphEdge, GraphNode } from "@/lib/api";
import type { AggregateData, PlaygroundPost } from "@/lib/playground";
import { compact, fmtTime, sentimentColor } from "@/lib/utils";
import { ExternalLink, ScrollText } from "lucide-react";
import { useMemo } from "react";
import type { StageState } from "./StageCard";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const str = (o: Obj | null | undefined, k: string): string | null => {
  const v = o?.[k];
  return typeof v === "string" && v.trim() ? v : null;
};
const num = (o: Obj | null | undefined, k: string): number | null => {
  const v = o?.[k];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};
const arr = (o: Obj | null | undefined, k: string): unknown[] => {
  const v = o?.[k];
  return Array.isArray(v) ? v : [];
};
const obj = (o: Obj | null | undefined, k: string): Obj | null => {
  const v = o?.[k];
  return isObj(v) ? v : null;
};
const strings = (v: unknown[]): string[] => v.filter((x): x is string => typeof x === "string" && !!x.trim());

export const PLATFORM_COLOR: Record<string, string> = {
  youtube: "#ff6b8b",
  instagram: "#a577ff",
  x: "#9aa4c2",
  telegram: "#3dd0e3",
  bluesky: "#7c8bff",
  rss: "#ffb454",
};

export const PLATFORM_LABEL: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  x: "X",
  telegram: "Telegram",
  bluesky: "Bluesky",
  rss: "News (RSS)",
};

export function PlatformDot({ platform, size = 22 }: { platform: string; size?: number }) {
  const color = PLATFORM_COLOR[platform] ?? "#8b93a7";
  const label = PLATFORM_LABEL[platform] ?? platform;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
      style={{ width: size, height: size, background: `${color}22`, color, boxShadow: `inset 0 0 0 1px ${color}55` }}
      title={label}
    >
      {label[0]}
    </span>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">{children}</div>;
}

function Chips({ items, tone = "neutral", prefix = "" }: { items: string[]; tone?: "neutral" | "accent" | "violet" | "emerald" | "amber" | "rose"; prefix?: string }) {
  if (!items.length) return <span className="text-xs text-[color:var(--muted)]">none</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t, i) => (
        <Badge key={`${t}-${i}`} tone={tone}>
          {prefix}
          {t}
        </Badge>
      ))}
    </div>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-3 ${className}`}>{children}</div>;
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--track)]">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

function JsonView({ value }: { value: unknown }) {
  return (
    <pre className="max-h-56 overflow-auto rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-3 font-mono text-[11px] leading-snug text-[color:var(--muted)]">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function SentimentDistribution({ dist }: { dist: Obj | null }) {
  const pos = num(dist, "positive") ?? 0;
  const neu = num(dist, "neutral") ?? 0;
  const neg = num(dist, "negative") ?? 0;
  const total = pos + neu + neg;
  if (!total) return <span className="text-xs text-[color:var(--muted)]">no scored items</span>;
  const seg = [
    { k: "positive", v: pos, c: "var(--emerald)" },
    { k: "neutral", v: neu, c: "#8b93a7" },
    { k: "negative", v: neg, c: "var(--rose)" },
  ];
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-[color:var(--track)]">
        {seg.map((s) => (s.v ? <div key={s.k} style={{ width: `${(s.v / total) * 100}%`, background: s.c }} title={`${s.k} ${s.v}`} /> : null))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-[color:var(--muted)]">
        {seg.map((s) => (
          <span key={s.k} className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: s.c }} />
            {s.k} {s.v} ({Math.round((s.v / total) * 100)}%)
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- per-stage renderers ---------------- */

function ResolveView({ o }: { o: Obj }) {
  const sources = arr(o, "sources").filter(isObj);
  if (sources.length) {
    return (
      <div className="space-y-1.5">
        {sources.map((s, i) => (
          <div key={`${str(s, "name")}-${i}`} className="flex items-center gap-2 text-xs">
            <PlatformDot platform={str(s, "platform") ?? ""} size={18} />
            <span className="text-[color:var(--fg)]">{str(s, "name")}</span>
            <Badge tone={str(s, "status") === "planned" ? "emerald" : "amber"}>{str(s, "status")}</Badge>
            {str(s, "reason") && <span className="text-[color:var(--muted)]">{str(s, "reason")}</span>}
          </div>
        ))}
        <div className="text-[11px] text-[color:var(--muted)]">
          cap {num(o, "max_posts")} posts · budget {num(o, "budget_s")} s
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <PlatformDot platform={str(o, "platform") ?? ""} />
      <Badge tone="accent">{PLATFORM_LABEL[str(o, "platform") ?? ""] ?? str(o, "platform")}</Badge>
      <span className="font-mono text-[color:var(--muted)]">id {str(o, "native_id")}</span>
      <span className="truncate font-mono text-[color:var(--muted)]">{str(o, "canonical_url")}</span>
      {o.cached_available === true && <Badge tone="emerald">cached copy available</Badge>}
    </div>
  );
}

function FetchView({ o }: { o: Obj }) {
  const eng = obj(o, "engagement") ?? {};
  const thumb = str(o, "thumbnail_url");
  const title = str(o, "title");
  const text = str(o, "text");
  const failures = strings(arr(o, "failures"));
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- remote platform thumbnail, not a Next asset
        <img
          src={thumb}
          alt=""
          referrerPolicy="no-referrer"
          className="h-28 w-full shrink-0 rounded-xl object-cover ring-1 ring-[color:var(--line)] sm:w-48"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <PlatformDot platform={str(o, "platform") ?? ""} />
          <span className="text-sm font-semibold text-[color:var(--fg)]">{str(o, "author") ?? "unknown author"}</span>
          {str(o, "created_at") && <span className="text-[11px] text-[color:var(--muted)]">{fmtTime(str(o, "created_at")!)}</span>}
          {str(o, "method") && <Badge tone="violet">via {str(o, "method")}</Badge>}
          {o.cached === true && <Badge tone="amber">cached source</Badge>}
          {o.best_effort === true && <Badge tone="amber">best-effort</Badge>}
        </div>
        {title && <div className="text-[13px] font-medium text-[color:var(--fg)]">{title}</div>}
        {text && <p className="line-clamp-4 whitespace-pre-line text-[12.5px] leading-relaxed text-[color:var(--fg)]/90">{text}</p>}
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(eng)
            .filter(([, v]) => typeof v === "number")
            .map(([k, v]) => (
              <span key={k} className="chip rounded-full px-2 py-0.5 text-[11px] text-[color:var(--muted)]">
                {k} <span className="font-semibold text-[color:var(--fg)]">{compact(v as number)}</span>
              </span>
            ))}
          {strings(arr(o, "hashtags")).map((h, i) => (
            <Badge key={`h-${h}-${i}`} tone="accent">#{h}</Badge>
          ))}
        </div>
        {failures.length > 0 && (
          <div className="text-[11px] text-[color:var(--muted)]">tried first: {failures.join(" · ")}</div>
        )}
      </div>
    </div>
  );
}

function CommentsView({ o }: { o: Obj }) {
  const sample = arr(o, "sample").filter(isObj).slice(0, 3);
  const total = num(o, "reported_total");
  return (
    <div className="space-y-2">
      <div className="text-xs text-[color:var(--muted)]">
        <span className="font-semibold text-[color:var(--fg)]">{num(o, "count") ?? 0}</span> comments collected
        {total != null && <> of {compact(total)} on the post</>} · commenter handles are hashed
      </div>
      {sample.map((c, i) => (
        <Panel key={`c-${i}`} className="py-2">
          <div className="flex items-center gap-2 text-[11px] text-[color:var(--muted)]">
            <span className="font-mono">@{str(c, "author")}</span>
            {num(c, "likes") != null && <span>♥ {compact(num(c, "likes")!)}</span>}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[color:var(--fg)]">{str(c, "text")}</p>
        </Panel>
      ))}
    </div>
  );
}

function MediaView({ o }: { o: Obj }) {
  const files = arr(o, "files").filter(isObj);
  return (
    <div className="space-y-1.5">
      {files.map((f, i) => (
        <div key={`${str(f, "name")}-${i}`} className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="accent">{str(f, "kind")}</Badge>
          <span className="font-mono text-[color:var(--fg)]">{str(f, "name")}</span>
          {num(f, "seconds") != null && <span className="text-[color:var(--muted)]">{num(f, "seconds")} s</span>}
          {num(f, "bytes") != null && <span className="text-[color:var(--muted)]">{(num(f, "bytes")! / 1e6).toFixed(1)} MB</span>}
        </div>
      ))}
      {num(o, "cut_to_s") != null && files.some((f) => num(f, "seconds") != null) && (
        <div className="text-[11px] text-[color:var(--muted)]">cut to first {num(o, "cut_to_s")} s with ffmpeg</div>
      )}
    </div>
  );
}

function TranscribeView({ o, live }: { o: Obj | null; live: Obj | null }) {
  const src = o ?? live;
  const transcript = str(src, "transcript");
  const lang = str(src, "language");
  const prob = num(o, "language_probability");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {lang && <Badge tone="accent">language {lang}</Badge>}
        {prob != null && <Badge tone="neutral">p = {prob.toFixed(2)}</Badge>}
        {num(o, "seconds_processed") != null && <Badge tone="neutral">{num(o, "seconds_processed")} s of audio</Badge>}
      </div>
      <Panel>
        <p data-testid="transcript-text" className="max-h-44 overflow-y-auto whitespace-pre-line text-[12.5px] leading-relaxed text-[color:var(--fg)]">
          {transcript ?? "…"}
        </p>
      </Panel>
    </div>
  );
}

function KV({ k, v }: { k: string; v: string | null }) {
  if (!v) return null;
  return (
    <div className="text-[12.5px] leading-relaxed">
      <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">{k}</span>
      <span className="text-[color:var(--fg)]">{v}</span>
    </div>
  );
}

function VisualView({ o }: { o: Obj }) {
  const frames = strings(arr(o, "keyframes"));
  const moments = arr(o, "key_moments").filter(isObj);
  const speakers = arr(o, "speakers").filter(isObj);
  return (
    <div className="space-y-3">
      {frames.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {frames.map((b64, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- inline base64 keyframe from the API
            <img key={`kf-${i}`} src={`data:image/jpeg;base64,${b64}`} alt={`keyframe ${i + 1}`} className="aspect-video w-full rounded-lg object-cover ring-1 ring-[color:var(--line)]" />
          ))}
        </div>
      )}
      <div className="space-y-1">
        <KV k="scene" v={str(o, "scene")} />
        <KV k="on-screen text" v={str(o, "on_screen_text")} />
        <KV k="setting" v={str(o, "setting")} />
        <KV k="content" v={str(o, "content_type")} />
        <KV k="tone" v={str(o, "tone")} />
        <KV k="audio" v={str(o, "audio_summary")} />
      </div>
      {strings(arr(o, "people_objects")).length > 0 && (
        <div>
          <Label>people & objects</Label>
          <Chips items={strings(arr(o, "people_objects"))} />
        </div>
      )}
      {strings(arr(o, "notable_logos_or_symbols")).length > 0 && (
        <div>
          <Label>logos & symbols</Label>
          <Chips items={strings(arr(o, "notable_logos_or_symbols"))} tone="violet" />
        </div>
      )}
      {speakers.length > 0 && (
        <div>
          <Label>speakers</Label>
          <Chips items={speakers.map((s) => `${str(s, "who") ?? "?"}${str(s, "role") ? ` (${str(s, "role")})` : ""}`)} tone="accent" />
        </div>
      )}
      {moments.length > 0 && (
        <div>
          <Label>key moments</Label>
          <div className="space-y-1">
            {moments.slice(0, 6).map((m, i) => (
              <div key={`m-${i}`} className="flex gap-2 text-[12px]">
                <span className="shrink-0 font-mono text-[color:var(--accent-2)]">{String(m.t ?? "")}</span>
                <span className="text-[color:var(--fg)]">{str(m, "description")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function LanguageView({ o }: { o: Obj }) {
  const per = obj(o, "per_source") ?? {};
  const chips: string[] = [];
  for (const [k, v] of Object.entries(per)) {
    if (typeof v === "string") chips.push(`${k}: ${v}`);
    else if (isObj(v)) chips.push(`${k}: ${Object.entries(v).map(([l, n]) => `${l} ×${n}`).join(", ")}`);
  }
  if (str(o, "spoken_language")) chips.push(`spoken: ${str(o, "spoken_language")}`);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {str(o, "dominant") && <Badge tone="accent">dominant {str(o, "dominant")}</Badge>}
      {o.code_mixed === true && <Badge tone="violet">code-mixed</Badge>}
      {chips.map((c, i) => (
        <Badge key={`l-${i}`}>{c}</Badge>
      ))}
    </div>
  );
}

function SentimentView({ o }: { o: Obj }) {
  const pol = num(o, "polarity") ?? 0;
  const conf = num(o, "confidence") ?? 0;
  const go = obj(o, "goemotion");
  const per = obj(o, "per_source") ?? {};
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-5">
        <RadialGauge value={(pol + 1) / 2} size={78} color={sentimentColor(pol)} label={pol.toFixed(2)} sublabel="polarity" />
        <RadialGauge value={conf} size={78} label={`${Math.round(conf * 100)}%`} sublabel="confidence" />
        {go && num(go, "score") != null && (
          <RadialGauge value={num(go, "score")!} size={78} color="var(--violet)" label={str(go, "label") ?? "?"} sublabel="GoEmotions" />
        )}
        <div className="space-y-1.5 text-xs">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={pol > 0.12 ? "emerald" : pol < -0.12 ? "rose" : "neutral"}>{str(o, "label") ?? "label"}</Badge>
            <Badge tone="accent">stance {str(o, "stance") ?? "?"}</Badge>
            {str(o, "ps_emotion") && <Badge tone="violet">emotion {str(o, "ps_emotion")}</Badge>}
            {o.escalated === true && <Badge tone="amber">escalated to LLM</Badge>}
          </div>
          {num(o, "derived_text_chars") != null && (
            <div className="text-[11px] text-[color:var(--muted)]">scored {num(o, "derived_text_chars")} chars of caption + transcript + on-screen text</div>
          )}
        </div>
      </div>
      {Object.keys(per).length > 0 && (
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(per).map(([k, v]) =>
            typeof v === "number" ? (
              <div key={k}>
                <div className="flex justify-between text-[11px]">
                  <span className="capitalize text-[color:var(--fg)]">{k}</span>
                  <span className="tabular-nums text-[color:var(--muted)]">{v.toFixed(2)}</span>
                </div>
                <Bar value={(v + 1) / 2} color={sentimentColor(v)} />
              </div>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

function AudienceView({ o }: { o: Obj }) {
  const emotions = obj(o, "emotions") ?? {};
  const top = obj(o, "most_liked");
  const agree = num(o, "agreement_with_post");
  return (
    <div className="space-y-3">
      <SentimentDistribution dist={obj(o, "distribution")} />
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(emotions).map(([k, v]) => (
          <Badge key={k} tone="violet">
            {k} {String(v)}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] text-[color:var(--muted)]">
        {num(o, "count") != null && <span>{num(o, "count")} comments scored</span>}
        {num(o, "avg_polarity") != null && <span>avg polarity {num(o, "avg_polarity")!.toFixed(2)}</span>}
        {agree != null && <span>{Math.round(agree * 100)}% agree with the post&apos;s tone ({str(o, "post_label")})</span>}
      </div>
      {top && (
        <Panel className="py-2">
          <Label>most-liked comment</Label>
          <p className="text-[12.5px] text-[color:var(--fg)]">{str(top, "text")}</p>
          <div className="mt-1 flex gap-2 text-[11px] text-[color:var(--muted)]">
            <span className="font-mono">@{str(top, "author")}</span>
            {num(top, "likes") != null && <span>♥ {compact(num(top, "likes")!)}</span>}
            {str(top, "label") && <span>{str(top, "label")}</span>}
          </div>
        </Panel>
      )}
    </div>
  );
}

function TopicsView({ o }: { o: Obj }) {
  const topics = arr(o, "topics").filter(isObj);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {topics.map((t, i) => (
          <Panel key={`t-${i}-${str(t, "label")}`} className="py-2">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-[color:var(--fg)]">{str(t, "label")}</span>
              {num(t, "size") != null && <Badge>{num(t, "size")} docs</Badge>}
            </div>
            <div className="mt-1 text-[11px] text-[color:var(--muted)]">{strings(arr(t, "keywords")).join(" · ")}</div>
          </Panel>
        ))}
      </div>
      {strings(arr(o, "hashtags")).length > 0 && (
        <div>
          <Label>hashtags</Label>
          <Chips items={strings(arr(o, "hashtags"))} tone="accent" prefix="#" />
        </div>
      )}
      {strings(arr(o, "top_keywords")).length > 0 && (
        <div>
          <Label>top keywords</Label>
          <Chips items={strings(arr(o, "top_keywords"))} />
        </div>
      )}
    </div>
  );
}

function NarrativeView({ o }: { o: Obj }) {
  const claims = arr(o, "claims").filter(isObj);
  const narratives = arr(o, "main_narratives").filter(isObj);
  const entities = obj(o, "entities") ?? {};
  const risk = obj(o, "misinformation_risk");
  const level = str(risk, "level");
  return (
    <div className="space-y-3">
      {str(o, "summary") && <p className="text-[13px] leading-relaxed text-[color:var(--fg)]">{str(o, "summary")}</p>}
      {narratives.length > 0 && (
        <div className="space-y-1.5">
          <Label>main narratives</Label>
          {narratives.map((n, i) => (
            <Panel key={`n-${i}`} className="py-2">
              <div className="text-[12.5px] font-semibold text-[color:var(--fg)]">{str(n, "title")}</div>
              {str(n, "description") && <div className="text-[12px] text-[color:var(--muted)]">{str(n, "description")}</div>}
            </Panel>
          ))}
        </div>
      )}
      {claims.length > 0 && (
        <div className="space-y-1">
          <Label>claims</Label>
          {claims.map((c, i) => (
            <div key={`cl-${i}`} className="flex items-start gap-2 text-[12.5px]">
              {c.check_worthy === true ? <Badge tone="amber">check-worthy</Badge> : <Badge>claim</Badge>}
              <span className="text-[color:var(--fg)]">{str(c, "text")}</span>
            </div>
          ))}
        </div>
      )}
      {Object.entries(entities).some(([, v]) => Array.isArray(v) && v.length) && (
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries(entities).map(([k, v]) =>
            Array.isArray(v) && v.length ? (
              <div key={k}>
                <Label>{k}</Label>
                <Chips items={strings(v).slice(0, 12)} />
              </div>
            ) : null,
          )}
        </div>
      )}
      <div className="space-y-1">
        <KV k="framing" v={str(o, "framing")} />
        <KV k="tone" v={str(o, "tone")} />
        <KV k="audience" v={str(o, "target_audience")} />
      </div>
      {risk && (
        <div className="flex flex-wrap items-start gap-2 text-[12px]">
          <Badge tone={level === "high" ? "rose" : level === "medium" ? "amber" : level === "low" ? "emerald" : "neutral"}>
            misinformation risk: {level ?? "?"}
          </Badge>
          {str(risk, "reason") && <span className="text-[color:var(--muted)]">{str(risk, "reason")}</span>}
        </div>
      )}
    </div>
  );
}

function NetworkView({ o, message }: { o: Obj; message: string | null }) {
  const nodes = arr(o, "nodes") as GraphNode[];
  const edges = arr(o, "edges") as GraphEdge[];
  const author = useMemo(() => new Set(strings(arr(o, "author_account_uids"))), [o]);
  const influencers = arr(o, "influencers").filter(isObj).slice(0, 5);
  const bots = arr(o, "bot_likelihood_top5").filter(isObj);
  const clusters = arr(o, "clusters").filter(isObj);
  const persisted = obj(o, "persisted");
  const dup = num(o, "duplicate_comment_ratio");
  return (
    <div className="space-y-3">
      {nodes.length > 0 && (
        <div>
          <InfluenceGraph nodes={nodes} edges={edges} clusterUids={author} />
          <div className="mt-1 text-[11px] text-[color:var(--muted)]">
            {num(o, "node_count")} accounts · {num(o, "edge_count")} interactions · {num(o, "communities")} communities · the poster is ringed
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Panel>
          <Label>top influencers (PageRank)</Label>
          {influencers.map((n, i) => (
            <div key={`inf-${i}`} className="flex justify-between font-mono text-[11.5px]">
              <span className="text-[color:var(--fg)]">@{str(n, "account")}</span>
              <span className="text-[color:var(--muted)]">{(num(n, "pagerank") ?? 0).toFixed(3)}</span>
            </div>
          ))}
        </Panel>
        <Panel>
          <Label>bot likelihood (top 5)</Label>
          {bots.map((b, i) => (
            <div key={`bot-${i}`} className="mb-1">
              <div className="flex justify-between font-mono text-[11.5px]">
                <span className="text-[color:var(--fg)]">@{str(b, "account")}</span>
                <span className="text-[color:var(--muted)]">{(num(b, "score") ?? 0).toFixed(2)} · {num(b, "posts")} posts</span>
              </div>
              <Bar value={num(b, "score") ?? 0} color="var(--amber)" />
            </div>
          ))}
        </Panel>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <Badge tone={clusters.length ? "rose" : "emerald"}>
          {clusters.length ? `${clusters.length} coordinated cluster(s)` : "no coordination detected"}
        </Badge>
        {dup != null && <Badge>duplicate comments {Math.round(dup * 100)}%</Badge>}
        {persisted && (
          <Badge tone="accent">
            stored {num(persisted, "posts_created")} new / {num(persisted, "posts_updated")} updated posts
          </Badge>
        )}
      </div>
    </div>
  );
}

function ContextView({ o }: { o: Obj }) {
  const per = obj(o, "per_platform") ?? {};
  const origins = arr(o, "origins").filter(isObj);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[color:var(--muted)]">
          <span className="font-semibold text-[color:var(--fg)]">{num(o, "related_count") ?? 0}</span> related posts already in SAMVAD for
        </span>
        <Chips items={strings(arr(o, "keywords"))} tone="accent" />
        {num(o, "avg_polarity") != null && <Badge>avg polarity {num(o, "avg_polarity")!.toFixed(2)}</Badge>}
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(per).map(([p, n]) => (
          <span key={p} className="chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-[color:var(--fg)]">
            <PlatformDot platform={p} size={16} /> {PLATFORM_LABEL[p] ?? p} {String(n)}
          </span>
        ))}
      </div>
      {origins.length > 0 && (
        <div>
          <Label>earliest post per platform</Label>
          <div className="space-y-1">
            {origins.map((r, i) => (
              <div key={`o-${i}`} className="flex items-start gap-2 text-[12px]">
                <PlatformDot platform={str(r, "platform") ?? ""} size={18} />
                <span className="shrink-0 text-[color:var(--muted)]">{str(r, "ts") ? fmtTime(str(r, "ts")!.replace(" ", "T")) : ""}</span>
                <span className="line-clamp-1 text-[color:var(--fg)]">{str(r, "text")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CollectView({ o, live }: { o: Obj | null; live: Obj | null }) {
  const src = o ?? live;
  const per = arr(src, "per_source").filter(isObj);
  if (!per.length) return null;
  return (
    <div className="space-y-1.5">
      {per.map((s, i) => (
        <div key={`s-${i}`} className="flex items-center gap-2 text-xs">
          <PlatformDot platform={str(s, "platform") ?? ""} size={18} />
          <span className="w-28 text-[color:var(--fg)]">{str(s, "name")}</span>
          <div className="flex-1">
            <Bar value={(num(s, "count") ?? 0) / Math.max(1, num(s, "cap") ?? 1)} color={PLATFORM_COLOR[str(s, "platform") ?? ""] ?? "var(--accent)"} />
          </div>
          <span className="w-24 text-right tabular-nums text-[color:var(--muted)]">
            {num(s, "count")} posts · {((num(s, "elapsed_ms") ?? 0) / 1000).toFixed(1)} s
          </span>
        </div>
      ))}
    </div>
  );
}

function AuditView({ o, onOpenAudit }: { o: Obj; onOpenAudit: () => void }) {
  const hash = str(o, "row_hash");
  const prev = str(o, "prev_hash");
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Badge tone="accent">seq #{num(o, "seq")}</Badge>
      <Badge>{str(o, "action")}</Badge>
      {hash && <span className="font-mono text-[color:var(--fg)]">hash {hash.slice(0, 12)}…</span>}
      {prev && <span className="font-mono text-[color:var(--muted)]">prev {prev.slice(0, 12)}…</span>}
      <Badge tone={o.chain_ok === true ? "emerald" : "rose"}>
        {o.chain_ok === true ? `chain intact · ${num(o, "checked")} checked` : "chain broken"}
      </Badge>
      <Button variant="glass" size="sm" className="ml-auto" onClick={onOpenAudit}>
        <ScrollText size={13} /> View in Audit Log
      </Button>
    </div>
  );
}

/** The real output of one stage. Returns null when there is nothing to show yet. */
export function StageView({ stage, onOpenAudit }: { stage: StageState; onOpenAudit: () => void }) {
  const o = stage.output;
  const live = stage.live;
  if (stage.id === "transcribe" && (o?.transcript || live?.transcript)) return <TranscribeView o={o} live={live} />;
  if (stage.id === "collect") return <CollectView o={o} live={live} />;
  if (!o || Object.keys(o).length === 0) return null;
  switch (stage.id) {
    case "resolve":
      return <ResolveView o={o} />;
    case "fetch":
      return <FetchView o={o} />;
    case "comments":
      return <CommentsView o={o} />;
    case "media":
      return <MediaView o={o} />;
    case "visual":
      return <VisualView o={o} />;
    case "language":
      return <LanguageView o={o} />;
    case "sentiment":
      return <SentimentView o={o} />;
    case "audience":
      return <AudienceView o={o} />;
    case "topics":
      return <TopicsView o={o} />;
    case "narrative":
      return <NarrativeView o={o} />;
    case "network":
      return <NetworkView o={o} message={stage.message} />;
    case "context":
      return <ContextView o={o} />;
    case "audit":
      return <AuditView o={o} onOpenAudit={onOpenAudit} />;
    default:
      return <JsonView value={o} />;
  }
}

/* ---------------- topic mode ---------------- */

export function postKey(p: PlaygroundPost): string {
  return `${p.post_uid}-${p.created_at}`;
}

export function TopicFeed({ posts }: { posts: PlaygroundPost[] }) {
  if (!posts.length) return <div className="py-6 text-center text-xs text-[color:var(--muted)]">Posts appear here as they are collected.</div>;
  return (
    <div className="space-y-2" data-testid="topic-feed">
      {posts.map((p) => {
        const s = p.sentiment;
        return (
          <div key={postKey(p)} data-testid="feed-item" className="animate-fade-up rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-2.5">
            <div className="flex items-center gap-2 text-[11px] text-[color:var(--muted)]">
              <PlatformDot platform={p.platform} size={18} />
              <span>{PLATFORM_LABEL[p.platform] ?? p.platform}</span>
              <span className="font-mono">@{p.author_hash ?? "?"}</span>
              {p.content_type === "comment" && <Badge>comment</Badge>}
              {s && (
                <Badge tone={s.label === "positive" ? "emerald" : s.label === "negative" ? "rose" : "neutral"} className="ml-auto">
                  {s.label} {s.polarity.toFixed(2)}
                </Badge>
              )}
            </div>
            <p className="mt-1 line-clamp-2 text-[12.5px] text-[color:var(--fg)]">{p.text}</p>
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-[color:var(--accent)] hover:underline">
                source <ExternalLink size={10} />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AggregatePanel({ data }: { data: AggregateData }) {
  const max = Math.max(1, ...Object.values(data.per_platform));
  return (
    <div className="space-y-3" data-testid="aggregate">
      <div className="text-xs text-[color:var(--muted)]">
        <span className="text-2xl font-semibold tabular-nums text-[color:var(--fg)]">{data.total}</span> posts collected
      </div>
      <div className="space-y-1.5">
        {Object.entries(data.per_platform).map(([p, n]) => (
          <div key={p} className="flex items-center gap-2 text-xs">
            <PlatformDot platform={p} size={16} />
            <span className="w-20 text-[color:var(--fg)]">{PLATFORM_LABEL[p] ?? p}</span>
            <div className="flex-1">
              <Bar value={n / max} color={PLATFORM_COLOR[p] ?? "var(--accent)"} />
            </div>
            <span className="w-6 text-right tabular-nums text-[color:var(--muted)]">{n}</span>
          </div>
        ))}
      </div>
      <SentimentDistribution dist={data.sentiment as unknown as Obj} />
      {data.top_hashtags.length > 0 && (
        <div>
          <Label>top hashtags</Label>
          <Chips items={data.top_hashtags.slice(0, 10)} tone="accent" prefix="#" />
        </div>
      )}
      {data.top_keywords.length > 0 && (
        <div>
          <Label>top keywords</Label>
          <Chips items={data.top_keywords.slice(0, 10)} />
        </div>
      )}
    </div>
  );
}
