"use client";

import { useEffect, useRef, useState } from "react";
import { askAgent, type AgentResponse, type AgentStep } from "@/lib/api";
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

// Feels-live pacing: reveal steps one at a time even though the API returns them at once.
const STEP_DELAY_MS = 550;

export default function AskSamvad({ compact = false }: { compact?: boolean }) {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<AgentResponse | null>(null);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [revealed, setRevealed] = useState(0); // how many steps are shown so far
  const [running, setRunning] = useState(false); // agent thinking / streaming steps
  const [error, setError] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const ask = async (question: string) => {
    if (!question.trim() || running) return;
    clearTimers();
    setRunning(true);
    setError(null);
    setAnswer(null);
    setSteps([]);
    setRevealed(0);
    try {
      const res = await askAgent(question);
      const trace = res.steps ?? [];
      setSteps(trace);
      if (trace.length === 0) {
        setAnswer(res);
        setRunning(false);
        return;
      }
      // Stage the reveal so it reads like an agent working through its plan.
      trace.forEach((_, i) => {
        timers.current.push(
          setTimeout(() => {
            setRevealed(i + 1);
            if (i === trace.length - 1) {
              // final answer lands just after the last step appears
              timers.current.push(
                setTimeout(() => {
                  setAnswer(res);
                  setRunning(false);
                }, STEP_DELAY_MS),
              );
            }
          }, STEP_DELAY_MS * i),
        );
      });
    } catch (e) {
      setError(String(e));
      setRunning(false);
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
      {showTrace && !compact && (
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
            {steps.slice(0, revealed).map((step, i) => {
              const Icon = STEP_ICON[step.kind] ?? Wrench;
              const isLast = i === revealed - 1;
              const pending = running && isLast;
              return (
                <li key={i} className="animate-fade-up">
                  <span
                    className={`absolute -left-[9px] flex h-4 w-4 items-center justify-center rounded-full ${
                      pending
                        ? "bg-[color:var(--accent)]"
                        : "bg-[color:var(--emerald)]"
                    }`}
                  >
                    {pending ? (
                      <span className="spin-slow inline-block h-2 w-2 rounded-full border-2 border-black/30 border-t-black" />
                    ) : (
                      <Check size={10} className="text-black" />
                    )}
                  </span>
                  <div className="flex items-start gap-2">
                    <Icon size={13} className="mt-0.5 shrink-0 text-[color:var(--accent)]" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[color:var(--fg)]">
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
            {running && revealed === 0 && (
              <li className="animate-fade-up text-xs text-[color:var(--muted)]">
                Interpreting your question…
              </li>
            )}
          </ol>
        </div>
      )}

      {/* Final grounded answer */}
      {answer && !compact && (
        <div className="glass mt-3 animate-fade-up p-4">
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
          {answer.note && <p className="mt-2 text-xs text-[color:var(--muted)]">{answer.note}</p>}
        </div>
      )}
    </div>
  );
}
