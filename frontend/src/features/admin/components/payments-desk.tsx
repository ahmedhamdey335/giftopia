"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { AuthenticatedImage } from "@/components/ui/authenticated-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/features/orders/status";
import { errorMessage } from "@/lib/api/errors";
import { formatEgp } from "@/lib/money";
import { cn } from "@/lib/utils";
import { adminApi } from "../admin-api";
import type { AdminPaymentItem } from "../types";

const STATUS_TABS = [
  { key: "pending", label: "Pending verification" },
  { key: "succeeded", label: "Confirmed" },
  { key: "failed", label: "Rejected" },
  { key: "all", label: "All" },
] as const;

export function PaymentsDesk() {
  const [status, setStatus] = useState<string>("pending");
  const [items, setItems] = useState<AdminPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminPaymentItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    adminApi
      .listPayments({ status })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load payments."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, tick]);

  async function handleConfirm(payment: AdminPaymentItem) {
    setBusyId(payment.id);
    try {
      await adminApi.confirmPayment(payment.id, `Verified ${payment.method} transfer`);
      toast.success(`Confirmed ${payment.kind} payment for #${payment.order_number}.`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not confirm payment."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(event: React.FormEvent) {
    event.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 3) {
      toast.error("Provide a short reason for rejecting this transfer.");
      return;
    }
    setBusyId(rejectTarget.id);
    try {
      await adminApi.rejectPayment(rejectTarget.id, rejectReason.trim());
      toast.success(`Rejected payment for #${rejectTarget.order_number}.`);
      setRejectTarget(null);
      setRejectReason("");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not reject payment."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Payment statuses">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={status === tab.key}
              onClick={() => {
                setLoading(true);
                setStatus(tab.key);
              }}
              className={cn(
                "min-h-10 rounded-xl border px-3.5 text-sm font-medium transition-colors",
                status === tab.key
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Button type="button" variant="outline" size="icon" aria-label="Refresh payments" onClick={reload}>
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
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
          No payments in this queue.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((payment) => (
            <div
              key={payment.id}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">#{payment.order_number}</span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium capitalize">
                    {payment.kind} · {payment.method.replace("_", " ")}
                  </span>
                  <span className="rounded-full border border-border px-2.5 py-0.5 text-xs capitalize">
                    {payment.status}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground">
                  {payment.customer_name} · {payment.customer_phone} · <strong className="text-foreground">{formatEgp(payment.amount)}</strong>
                </p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Payment Ref: {payment.reference}</span>
                  {payment.transfer_reference ? (
                    <span className="font-medium text-bronze">
                      Customer Transfer Ref: {payment.transfer_reference}
                    </span>
                  ) : (
                    <span>No transfer reference submitted yet</span>
                  )}
                  {payment.sender_phone && <span>Sender: {payment.sender_phone}</span>}
                  <span>Created {formatDate(payment.created_at)}</span>
                </div>

                {payment.failure_reason && (
                  <p className="text-xs text-destructive">Rejected: {payment.failure_reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {payment.receipt_url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setReceiptPreview(payment.receipt_url)}
                  >
                    <Eye className="size-4" /> Receipt
                  </Button>
                )}

                {payment.status === "pending" && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === payment.id}
                      onClick={() => void handleConfirm(payment)}
                    >
                      <CheckCircle2 className="size-4" />
                      {busyId === payment.id ? "Confirming…" : "Confirm"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === payment.id}
                      onClick={() => {
                        setRejectTarget(payment);
                        setRejectReason("");
                      }}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <XCircle className="size-4" /> Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {receiptPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receipt preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setReceiptPreview(null)}
        >
          <div className="max-h-[85vh] max-w-xl overflow-hidden rounded-2xl bg-card p-3 shadow-2xl">
            <AuthenticatedImage
              src={receiptPreview}
              alt="Customer transfer receipt"
              className="max-h-[75vh] w-auto rounded-xl object-contain"
            />
            <Button type="button" variant="secondary" size="sm" className="mt-2 w-full" onClick={() => setReceiptPreview(null)}>
              Close
            </Button>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-payment-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form onSubmit={handleReject} className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl">
            <h2 id="reject-payment-title" className="text-2xl font-display">
              Reject transfer #{rejectTarget.order_number}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The customer will see this reason on their order page and can submit a corrected transfer.
            </p>
            <Input
              className="mt-4"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Transfer amount did not match or reference not found."
              required
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={busyId !== null}>
                Reject transfer
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
