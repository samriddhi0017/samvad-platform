"use client";

import { useEffect, useState } from "react";
import { getAudit, verifyAudit, type AuditPage, type VerifyResponse } from "@/lib/api";
import { fmtTime, short } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ShieldCheck, XCircle, Link2 } from "lucide-react";

export function AuditLog() {
  const [page, setPage] = useState<AuditPage | null>(null);
  const [verify, setVerify] = useState<VerifyResponse | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getAudit(30).then(setPage).catch(() => setPage({ rows: [], total: 0 }));
  }, []);

  const runVerify = async () => {
    setBusy(true);
    try {
      setVerify(await verifyAudit());
    } catch {
      setVerify(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-[color:var(--muted)]">
          <Link2 size={15} /> Hash-chained, tamper-evident · {page?.total ?? 0} entries
        </div>
        <div className="flex items-center gap-3">
          {verify && (
            <span className={`inline-flex items-center gap-1.5 text-sm ${verify.ok ? "text-[color:var(--emerald)]" : "text-[color:var(--rose)]"}`}>
              {verify.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {verify.ok ? `Chain intact · ${verify.checked} checked` : `Broken at #${verify.broken_seq}`}
            </span>
          )}
          <Button variant="glass" size="sm" onClick={runVerify} disabled={busy}>
            <ShieldCheck size={14} /> {busy ? "Verifying…" : "Verify chain"}
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        {(page?.rows ?? []).map((r) => (
          <div key={r.seq} className="flex items-center gap-3 rounded-xl bg-[color:var(--panel)] px-3 py-2 ring-1 ring-[color:var(--line)]">
            <span className="w-8 text-center font-mono text-[11px] text-[color:var(--muted)]">#{r.seq}</span>
            <Badge tone="accent">{r.action ?? "—"}</Badge>
            <span className="flex-1 truncate text-xs text-[color:var(--fg)]">{r.actor ?? "system"}</span>
            <span className="hidden font-mono text-[10px] text-[color:var(--muted)] sm:inline">{short(r.row_hash ?? "", 10)}</span>
            <span className="w-28 text-right text-[11px] text-[color:var(--muted)]">{fmtTime(r.ts)}</span>
          </div>
        ))}
        {page && page.rows.length === 0 && (
          <div className="py-8 text-center text-sm text-[color:var(--muted)]">No audit entries yet.</div>
        )}
      </div>
    </div>
  );
}
