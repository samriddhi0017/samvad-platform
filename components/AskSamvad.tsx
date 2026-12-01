"use client";

import { useEffect, useRef, useState } from "react";
import { askAgentStream, type AgentResponse, type AgentStep } from "@/lib/api";
import { useDashboard } from "@/components/DataProvider";
import {
  Sparkles,
  CornerDownLeft,
  ListChecks,
  Wrench,
  PenLine,
  MessageCircle,
  Check,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const SUGGESTIONS = [
  "Who started this narrative?",
  "Are there coordinated campaigns?",
  "Who are the top influencers?",
  "What is the sentiment?",
];

const STEP_ICON = {
  plan: ListChecks,
  tool: Wrench,
  synthesize: PenLine,
  chat: MessageCircle,
} as const;

const STEP_VERB = {
  plan: "Planning",
  tool: "Using tool",
  synthesize: "Synthesizing",
  chat: "Responding",
} as const;

// `compact` (Overview) and the full Ask view render the same live trace and answer.
export default function AskSamvad(_props: { compact?: boolean }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<(AgentResponse & { elapsed_ms: number }) | null>(null);
  const [steps, setSteps] = useState<AgentStep[]>([]); // real steps, appended as the API streams them
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { scope } = useDashboard();
  // Topic of the last question that named one, so "who started this narrative?" follows it.
  const topic = useRef<string[]>([]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const ask = async (question: string) => {
    if (!question.trim() || running) return;
    const ctl = new AbortController();
    abortRef.current = ctl;
    setRunning(true);
    setError(null);
    setAnswer(null);
    setSteps([]);
    try {
      const res = await askAgentStream(
        question,
        scope,
        topic.current,
        (step) => setSteps((prev) => [...prev, step]),
        ctl.signal,
      );
      if (res.scope && (res.scope.source === "question" || res.scope.source === "previous")) {
        topic.current = res.scope.keywords;
      }
      setAnswer(res);
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (abortRef.current === ctl) setRunning(false);
    }
  };

  const showTrace = running || steps.length > 0;

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="glass flex items-center gap-2 p-1.5 pl-4"
      >
        <Sparkles size={17} className="shrink-0 text-[color:var(--accent)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask SAMVAD in plain language (English / Hindi)…"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[color:var(--fg)] placeholder:text-[color:var(--muted)] outline-none"
        />
        <button
          type="submit"
          disabled={running}
          className="accent-btn flex h-9 items-center gap-1.5 rounded-full px-4 text-sm"
        >
          {running ? (
            <span className="spin-slow inline-block h-3.5 w-3.5 rounded-full border-2 border-black/30 border-t-black" />
          ) : (
            <CornerDownLeft size={15} />
          )}
          {running ? "Working" : "Ask"}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => {
              setQ(s);
              ask(s);
            }}
            className="chip rounded-full px-3 py-1 text-xs text-[color:var(--muted)] transition hover:text-[color:var(--fg)]"
          >
            {s}
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-[color:var(--rose)]">{error}</p>}

      {/* Live agent step timeline */}
      {showTrace && (
        <div className="glass mt-3 animate-fade-up p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--muted)]">
              Agent trace
            </span>
            {running && (
              <span className="text-[10px] text-[color:var(--muted)]">· working…</span>
            )}
          </div>
          <ol className="relative ml-1 space-y-3 border-l border-[color:var(--line)] pl-4">
            {steps.map((step, i) => {
              const Icon = STEP_ICON[step.kind] ?? Wrench;
              return (
                <li key={i} className="relative animate-fade-up">
                  <span className="absolute -left-[25px] top-0 flex h-4 w-4 items-center justify-center rounded-full bg-[color:var(--emerald)]">
                    <Check size={10} className="text-black" />
                  </span>
                  <div className="flex items-start gap-2">
                    <Icon size={13} className="mt-0.5 shrink-0 text-[color:var(--accent)]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[color:var(--fg)]">
                        {step.elapsed_ms != null && (
                          <span className="float-right ml-2 tabular-nums text-[10px] font-normal text-[color:var(--muted)]">
                            {(step.elapsed_ms / 1000).toFixed(1)} s
                          </span>
                        )}
                        <span className="text-[color:var(--muted)]">
                          {STEP_VERB[step.kind]}
                          {step.tool ? ` · ${step.tool}` : ""}:
                        </span>{" "}
                        {step.label}
                      </p>
                      {step.detail && (
                        <p className="mt-0.5 truncate text-[11px] text-[color:var(--muted)]">
                          {step.detail}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
            {running && (
              <li className="relative animate-fade-up text-xs text-[color:var(--muted)]">
                <span className="absolute -left-[25px] top-0 flex h-4 w-4 items-center justify-center rounded-full bg-[color:var(--accent)]">
                  <span className="spin-slow inline-block h-2 w-2 rounded-full border-2 border-black/30 border-t-black" />
                </span>
                {steps.length === 0 ? "Interpreting your question…" : "Working on the next step…"}
              </li>
            )}
          </ol>
        </div>
      )}

      {/* Final grounded answer */}
      {answer && (
        <div className="glass mt-3 animate-fade-up p-4" data-testid="ask-answer">
          <p className="text-sm leading-relaxed text-[color:var(--fg)]">{answer.answer}</p>
          {answer.tools_used.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wide text-[color:var(--muted)]">
                tools
              </span>
              {answer.tools_used.map((t) => (
                <Badge key={t} tone="violet">
                  {t}
                </Badge>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-[color:var(--muted)]">
            {answer.note} Answered in {(answer.elapsed_ms / 1000).toFixed(1)} s.
          </p>
        </div>
      )}
    </div>
  );
}
