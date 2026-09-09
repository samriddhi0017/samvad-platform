"use client";

import { useEffect, useState } from "react";
import { getHealth, type HealthResponse } from "@/lib/api";

type State =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error" };

export default function ApiStatus() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    getHealth()
      .then((data) => active && setState({ kind: "ok", data }))
      .catch(() => active && setState({ kind: "error" }));
    return () => {
      active = false;
    };
  }, []);

  const color = state.kind === "ok" ? "#34e0a1" : state.kind === "error" ? "#ff6b8b" : "#ffb454";
  const label =
    state.kind === "ok"
      ? `API online · v${state.data.version}`
      : state.kind === "error"
        ? "API offline"
        : "Connecting…";

  return (
    <div className="chip inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-[color:var(--muted)]">
      <span className="relative flex h-2 w-2">
        <span className="pulse-dot absolute inline-flex h-full w-full rounded-full" style={{ background: color }} />
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: color }} />
      </span>
      {label}
    </div>
  );
}
