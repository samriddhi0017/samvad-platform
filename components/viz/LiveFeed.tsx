"use client";

import type { Post } from "@/lib/api";
import { fmtTime, short } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Heart, MessageCircle, Repeat2, Send } from "lucide-react";

const PLATFORM_STYLE: Record<string, { color: string; label: string }> = {
  telegram: { color: "#3dd0e3", label: "Telegram" },
  rss: { color: "#ffb454", label: "RSS" },
  reddit: { color: "#ff6b8b", label: "Reddit" },
  youtube: { color: "#ff6b8b", label: "YouTube" },
  bluesky: { color: "#7c8bff", label: "Bluesky" },
  instagram: { color: "#a577ff", label: "Instagram" },
  facebook: { color: "#7c8bff", label: "Facebook" },
  x: { color: "#eef1fb", label: "X" },
  demo: { color: "#8b93a7", label: "Demo (synthetic)" },
};

function Eng({ icon, value }: { icon: React.ReactNode; value?: number }) {
  if (value == null) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[color:var(--muted)]">
      {icon} {value}
    </span>
  );
}

export function LiveFeed({ posts, limit }: { posts: Post[]; limit?: number }) {
  const rows = limit ? posts.slice(0, limit) : posts;
  if (rows.length === 0) {
    return <div className="py-8 text-center text-sm text-[color:var(--muted)]">No posts collected yet.</div>;
  }
  return (
    <div className="space-y-2">
      {rows.map((p, i) => {
        const style = PLATFORM_STYLE[p.platform] ?? { color: "#8b93a7", label: p.platform };
        const eng = p.engagement ?? {};
        // RSS feeds carry no likes/shares/views: show counts only when the source reported some.
        const hasEng = Object.values(eng).some((v) => typeof v === "number" && v > 0);
        return (
          <div
            // RSS re-publishes store the same post_uid with a new created_at (PK is both).
            key={p.created_at ? `${p.post_uid}-${p.created_at}` : `${p.post_uid}-${i}`}
            className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)] p-3.5 transition hover:bg-[color:var(--panel-2)]"
            style={{ animation: `fadeUp 0.4s ${Math.min(i * 0.03, 0.4)}s both` }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold"
                  style={{ background: `${style.color}22`, color: style.color, boxShadow: `inset 0 0 0 1px ${style.color}44` }}
                >
                  {style.label[0]}
                </span>
                <div className="leading-tight">
                  <div className="font-mono text-xs text-[color:var(--fg)]">
                    @{p.account_uid ? short(p.account_uid, 12) : "unknown"}
                  </div>
                  <div className="text-[10px] text-[color:var(--muted)]">
                    {style.label} · {fmtTime(p.created_at)}
                  </div>
                </div>
              </div>
              {p.lang && <Badge tone="neutral">{p.lang}</Badge>}
            </div>
            {p.text && (
              <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[color:var(--fg)]">{p.text}</p>
            )}
            {p.media_understanding &&
              (p.media_understanding.transcript ||
                p.media_understanding.ocr_text ||
                p.media_understanding.vlm_summary) && (
                <div className="mt-2 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel-2)] p-2.5">
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                    What the media says
                  </div>
                  <div className="space-y-1.5">
                    {p.media_understanding.transcript && (
                      <div className="flex gap-1.5 text-[12px] leading-snug text-[color:var(--fg)]">
                        <span className="chip shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[color:var(--accent-2)]">
                          transcript
                        </span>
                        <span className="line-clamp-2">{p.media_understanding.transcript}</span>
                      </div>
                    )}
                    {p.media_understanding.ocr_text && (
                      <div className="flex gap-1.5 text-[12px] leading-snug text-[color:var(--fg)]">
                        <span className="chip shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[color:var(--amber)]">
                          ocr
                        </span>
                        <span className="line-clamp-2">{p.media_understanding.ocr_text}</span>
                      </div>
                    )}
                    {p.media_understanding.vlm_summary && (
                      <div className="flex gap-1.5 text-[12px] leading-snug text-[color:var(--fg)]">
                        <span className="chip shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[color:var(--violet)]">
                          vision
                        </span>
                        <span className="line-clamp-2">{p.media_understanding.vlm_summary}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            <div className="mt-2 flex items-center gap-4 text-[11px]">
              {hasEng ? (
                <>
                  <Eng icon={<Heart size={12} />} value={eng.likes ?? eng.reactions} />
                  <Eng icon={<Repeat2 size={12} />} value={eng.reposts ?? eng.retweets ?? eng.shares} />
                  <Eng icon={<MessageCircle size={12} />} value={eng.comments ?? eng.replies} />
                  <Eng icon={<Send size={12} />} value={eng.views} />
                </>
              ) : (
                <span className="text-[10px] text-[color:var(--muted)]">no engagement counts from this source</span>
              )}
              {p.source_url && (
                <a
                  href={p.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto text-[color:var(--accent)] hover:underline"
                >
                  source ↗
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
