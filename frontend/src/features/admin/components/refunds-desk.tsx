"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AuthenticatedImage } from "@/components/ui/authenticated-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/features/orders/status";
import { errorMessage } from "@/lib/api/errors";
import { formatEgp } from "@/lib/money";
import { cn } from "@/lib/utils";
import { adminApi } from "../admin-api";
import type { AdminRefundItem } from "../types";

const REFUND_TABS = ["requested", "approved", "refunded", "rejected", "failed", "all"] as const;

export function RefundsDesk() {
  const [status, setStatus] = useState<string>("requested");
  const [items, setItems] = useState<AdminRefundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<AdminRefundItem | null>(null);
  const [approveEgp, setApproveEgp] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [rejectTarget, setRejectTarget] = useState<AdminRefundItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    adminApi
      .listRefunds({ status: status === "all" ? undefined : status })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load refund claims."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, tick]);

  async function submitApprove(event: React.FormEvent) {
    event.preventDefault();
    if (!approveTarget) return;
    const piasters = approveEgp.trim() ? Math.round(Number(approveEgp) * 100) : undefined;
    if (piasters !== undefined && (!Number.isFinite(piasters) || piasters < 1)) {
      toast.error("Enter a valid positive EGP amount.");
      return;
    }
    setBusy(true);
    try {
      await adminApi.approveRefund(approveTarget.id, {
        approved_amount: piasters,
        note: decisionNote.trim() || undefined,
      });
      toast.success(`Refund claim #${approveTarget.id} processed.`);
      setApproveTarget(null);
      setDecisionNote("");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not approve refund."));
    } finally {
      setBusy(false);
    }
  }

  async function submitReject(event: React.FormEvent) {
    event.preventDefault();
    if (!rejectTarget || decisionNote.trim().length < 3) {
      toast.error("Enter a note explaining the rejection.");
      return;
    }
    setBusy(true);
    try {
      await adminApi.rejectRefund(rejectTarget.id, decisionNote.trim());
      toast.success(`Refund claim #${rejectTarget.id} rejected.`);
      setRejectTarget(null);
      setDecisionNote("");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not reject refund."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Refund status filters">
          {REFUND_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={status === tab}
              onClick={() => {
                setLoading(true);
                setStatus(tab);
              }}
              className={cn(
                "min-h-10 rounded-xl border px-3.5 text-sm font-medium capitalize transition-colors",
                status === tab
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        <Button type="button" variant="outline" size="icon" aria-label="Refresh refunds" onClick={reload}>
          <RefreshCw className="size-4" />
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((key) => (
            <div key={key} className="h-36 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
          No refund requests found.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((claim) => (
            <div key={claim.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">Claim #{claim.id} · #{claim.order_number}</span>
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium capitalize">
                      {claim.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {claim.customer_name} · Requested {formatEgp(claim.requested_amount)} · {formatDate(claim.created_at)}
                  </p>
                </div>

                {(claim.status === "requested" || claim.status === "failed") && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setApproveTarget(claim);
                        setApproveEgp(String((claim.requested_amount / 100).toFixed(2)));
                        setDecisionNote("");
                      }}
                    >
                      <CheckCircle2 className="size-4" /> Approve
                    </Button>
                    {claim.status === "requested" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => {
                          setRejectTarget(claim);
                          setDecisionNote("");
                        }}
                      >
                        <XCircle className="size-4" /> Reject
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <p className="text-sm text-foreground">“{claim.reason}”</p>

              {claim.decision_note && (
                <p className="rounded-lg bg-muted/50 p-2.5 text-xs text-muted-foreground">
                  <strong className="text-foreground">Staff note:</strong> {claim.decision_note}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">Customer evidence ({claim.evidence.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {claim.evidence.map((ev) => (
                      <div key={ev.id} className="size-16 overflow-hidden rounded-lg border border-border">
                        <AuthenticatedImage src={ev.url} alt="Refund evidence" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">QC photos ({claim.qc_photos.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {claim.qc_photos.map((qc, i) => (
                      <div key={`${qc.item_id}-${i}`} className="size-16 overflow-hidden rounded-lg border border-border">
                        <AuthenticatedImage src={qc.url} alt="QC photo" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">Approved proofs</p>
                  {claim.approved_proofs.length === 0 ? (
                    <p className="text-xs text-muted-foreground">None</p>
                  ) : (
                    <ul className="space-y-1 text-xs">
                      {claim.approved_proofs.map((p, i) => (
                        <li key={i}>v{p.version}: “{p.text}”</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {approveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-refund-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setApproveTarget(null);
          }}
        >
          <form onSubmit={submitApprove} className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
            <h2 id="approve-refund-title" className="text-2xl font-display">Approve refund #{approveTarget.order_number}</h2>
            <div className="mt-4 flex flex-col gap-3">
              <div>
                <Label htmlFor="approve_egp">Amount in EGP (max {formatEgp(approveTarget.requested_amount)})</Label>
                <Input id="approve_egp" type="number" step="0.01" min="0.01" value={approveEgp} onChange={(e) => setApproveEgp(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="approve_note">Staff note (optional)</Label>
                <Input id="approve_note" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="e.g. Partial refund via InstaPay" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Processing…" : "Approve refund"}</Button>
            </div>
          </form>
        </div>
      )}

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-refund-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form onSubmit={submitReject} className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
            <h2 id="reject-refund-title" className="text-2xl font-display">Reject claim #{rejectTarget.order_number}</h2>
            <Input className="mt-4" value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Explain why this claim is rejected" required />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button>
              <Button type="submit" variant="destructive" disabled={busy}>Reject claim</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
