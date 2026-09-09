"use client";

import { useState } from "react";
import { useDashboard } from "@/components/DataProvider";
import { Search, X, Clock, SlidersHorizontal } from "lucide-react";

const TIME_PRESETS: { label: string; hours: number | null }[] = [
  { label: "All time", hours: null },
  { label: "24 hours", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
  { label: "90 days", hours: 24 * 90 },
];

export function ScopeBar() {
  const { scope, setScope, loading } = useDashboard();
  const [input, setInput] = useState("");
  const keywords = scope.keywords ?? [];

  const commit = (next: { keywords?: string[]; timeFrom?: string }) => {
    setScope({ ...scope, ...next });
  };

  const addKeyword = (raw: string) => {
    const kw = raw.trim().replace(/^#/, "");
    if (!kw) return;
    if (keywords.some((k) => k.toLowerCase() === kw.toLowerCase())) return;
    commit({ keywords: [...keywords, kw] });
    setInput("");
  };

  const removeKeyword = (kw: string) => {
    commit({ keywords: keywords.filter((k) => k !== kw) });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addKeyword(input);
    } else if (e.key === "Backspace" && input === "" && keywords.length) {
      removeKeyword(keywords[keywords.length - 1]);
    }
  };

  const onTimeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const hours = e.target.value === "null" ? null : Number(e.target.value);
    const timeFrom = hours == null ? undefined : new Date(Date.now() - hours * 3600_000).toISOString();
    commit({ timeFrom });
  };

  const currentPreset = (() => {
    if (!scope.timeFrom) return "null";
    const hours = Math.round((Date.now() - new Date(scope.timeFrom).getTime()) / 3600_000);
    const match = TIME_PRESETS.find((p) => p.hours === hours);
    return match ? String(match.hours) : "null";
  })();

  const active = keywords.length > 0 || !!scope.timeFrom;

  return (
    <div className="glass flex flex-wrap items-center gap-2 px-3 py-2">
      <SlidersHorizontal size={15} className="ml-1 shrink-0 text-[color:var(--accent)]" />
      <span className="mr-1 text-xs font-medium text-[color:var(--muted)]">Scope</span>

      {/* keyword chips */}
      {keywords.map((kw) => (
        <span key={kw} className="chip inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1 text-xs text-[color:var(--fg)]">
          #{kw}
          <button
            onClick={() => removeKeyword(kw)}
            className="flex h-4 w-4 items-center justify-center rounded-full text-[color:var(--muted)] hover:bg-[color:var(--panel-2)] hover:text-[color:var(--fg)]"
            aria-label={`Remove ${kw}`}
          >
            <X size={11} />
          </button>
        </span>
      ))}

      {/* keyword input */}
      <div className="flex min-w-[160px] flex-1 items-center gap-2 rounded-full px-2">
        <Search size={14} className="shrink-0 text-[color:var(--muted)]" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => addKeyword(input)}
          placeholder={keywords.length ? "Add keyword…" : "Filter by keyword, account or hashtag — press Enter"}
          className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[color:var(--fg)] placeholder:text-[color:var(--muted)] outline-none"
        />
      </div>

      {/* time preset */}
      <label className="chip inline-flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-1 text-xs text-[color:var(--muted)]">
        <Clock size={13} />
        <select
          value={currentPreset}
          onChange={onTimeChange}
          className="cursor-pointer bg-transparent pr-1 text-xs text-[color:var(--fg)] outline-none [&>option]:bg-[color:var(--bg)] [&>option]:text-[color:var(--fg)]"
        >
          {TIME_PRESETS.map((p) => (
            <option key={p.label} value={String(p.hours)}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      {active && (
        <button
          onClick={() => setScope({})}
          className="chip rounded-full px-2.5 py-1 text-xs text-[color:var(--muted)] transition hover:text-[color:var(--fg)]"
        >
          Clear
        </button>
      )}
      {loading && <span className="spin-slow ml-1 inline-block h-3.5 w-3.5 rounded-full border-2 border-[color:var(--muted)] border-t-transparent" />}
    </div>
  );
}
