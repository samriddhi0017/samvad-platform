// Playground client: example list + the SSE stream of a live analysis run.
// Event shapes mirror .agents/tasks/samvad-playground/plan.md ("Event schema") and
// backend/app/api/v1/playground.py. EventSource cannot POST, so the stream is read with
// fetch + ReadableStream and parsed by hand (blank-line separated blocks of `data:` lines).

import { API_BASE_URL } from "@/lib/api";

export type StageStatus = "pending" | "running" | "progress" | "done" | "skipped" | "error";

export interface RunEvent {
  type: "run";
  run_id: string;
  mode: "link" | "topic" | "example";
  input: Record<string, unknown>;
  cached: boolean;
  started_at: string;
}

export interface StageEvent {
  type: "stage";
  id: string;
  title: string;
  status: Exclude<StageStatus, "pending">;
  progress: number | null;
  message: string | null;
  model: string | null;
  elapsed_ms: number | null;
  output: Record<string, unknown> | null;
}

export interface PlaygroundPost {
  post_uid: string;
  platform: string;
  content_type?: string | null;
  author_hash: string | null;
  text: string | null;
  created_at: string;
  url: string | null;
  engagement: Record<string, number> | null;
  sentiment: { polarity: number; stance: string; label: string } | null;
}

export interface PostEvent {
  type: "post";
  post: PlaygroundPost;
}

export interface AggregateData {
  total: number;
  per_platform: Record<string, number>;
  sentiment: { positive: number; neutral: number; negative: number };
  top_hashtags: string[];
  top_keywords: string[];
}

export interface AggregateEvent {
  type: "aggregate";
  data: AggregateData;
}

export interface DoneEvent {
  type: "done";
  run_id: string | null;
  elapsed_ms: number | null;
  audit_seq: number | null;
}

export interface ErrorEvent {
  type: "error";
  message: string;
}

export type PlaygroundEvent = RunEvent | StageEvent | PostEvent | AggregateEvent | DoneEvent | ErrorEvent;

export interface Example {
  id: string;
  label: string;
  platform: string;
  url: string;
  cached: boolean;
}

export type RunBody =
  | { mode: "link"; url: string }
  | { mode: "topic"; topic: string }
  | { mode: "example"; example_id: string };

export async function getPlaygroundExamples(): Promise<Example[]> {
  const res = await fetch(`${API_BASE_URL}/playground/examples`, { cache: "no-store" });
  if (!res.ok) throw new Error(`examples failed: ${res.status}`);
  return res.json() as Promise<Example[]>;
}

async function errorDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown };
    const d = body.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      return d
        .map((x) => (x && typeof x === "object" && "msg" in x ? String((x as { msg: unknown }).msg) : String(x)))
        .join("; ");
    }
  } catch {
    // non-JSON error body: fall through to the status text
  }
  return res.statusText || "request failed";
}

function parseBlock(block: string): PlaygroundEvent | null {
  const data = block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(line.startsWith("data: ") ? 6 : 5))
    .join("\n");
  if (!data) return null; // ": keepalive" comments and empty blocks
  return JSON.parse(data) as PlaygroundEvent;
}

/** The SSE stream died before the run's `done` event (API restarted, network dropped, or silent). */
export class ConnectionLostError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectionLostError";
  }
}

// The server sends a ": keepalive" comment after 10 s of silence, so 35 s without a single byte
// means the connection is gone even if the socket was never closed.
const IDLE_LIMIT_MS = 35_000;

/**
 * POST /playground/run and call onEvent for every streamed event, in arrival order.
 * Throws ConnectionLostError when the stream errors, goes silent, or ends without `done`.
 */
export async function streamPlayground(
  body: RunBody,
  onEvent: (e: PlaygroundEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/playground/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      cache: "no-store",
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new ConnectionLostError("Could not reach the API. Is the SAMVAD stack running?");
  }
  if (!res.ok) {
    if (res.status === 409) {
      throw new Error("Another analysis is running. Wait for it to finish its current stage, then try again.");
    }
    throw new Error(`${res.status}: ${await errorDetail(res)}`);
  }
  if (!res.body) throw new Error("the browser returned no response stream");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sawDone = false;
  const emit = (event: PlaygroundEvent | null) => {
    if (!event) return;
    if (event.type === "done") sawDone = true;
    onEvent(event);
  };
  let idle: ReturnType<typeof setTimeout> | undefined;
  let silent = false;
  const arm = () => {
    clearTimeout(idle);
    idle = setTimeout(() => {
      silent = true;
      void reader.cancel();
    }, IDLE_LIMIT_MS);
  };
  try {
    arm();
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (signal.aborted) throw err;
        throw new ConnectionLostError("The connection to the API dropped mid-run (the API may have restarted).");
      }
      if (chunk.done) break;
      arm();
      buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, "\n");
      let cut = buffer.indexOf("\n\n");
      while (cut !== -1) {
        emit(parseBlock(buffer.slice(0, cut)));
        buffer = buffer.slice(cut + 2);
        cut = buffer.indexOf("\n\n");
      }
    }
  } finally {
    clearTimeout(idle);
  }
  emit(parseBlock(buffer + decoder.decode()));
  if (signal.aborted || sawDone) return;
  throw new ConnectionLostError(
    silent
      ? `No data from the API for ${IDLE_LIMIT_MS / 1000} s; the connection is gone.`
      : "The stream ended before the run finished (the API may have restarted).",
  );
}
