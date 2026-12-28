"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, CreditCard, Landmark, Smartphone, Upload } from "lucide-react";
import { toast } from "sonner";
import { AuthenticatedImage } from "@/components/ui/authenticated-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ordersApi, type Order, type PaymentMethod } from "@/features/orders/orders-api";
import { formatDate } from "@/features/orders/status";
import { useCatalogStore } from "@/features/studio/catalog/catalog-store";
import { errorMessage } from "@/lib/api/errors";
import { formatEgp } from "@/lib/money";
import { cn } from "@/lib/utils";

const ALL_METHODS: Record<PaymentMethod, { label: string; icon: typeof CreditCard }> = {
  instapay: { label: "InstaPay", icon: Landmark },
  vodafone_cash: { label: "Vodafone Cash", icon: Smartphone },
  card: { label: "Card", icon: CreditCard },
  wallet: { label: "Mobile wallet", icon: Smartphone },
};

function CopyableDetail({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`${label} copied.`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Please copy it manually.");
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-medium text-foreground">{value}</p>
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={handleCopy} className="shrink-0">
        {copied ? <Check className="size-4 text-sage" /> : <Copy className="size-4" />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

export function PaymentPanel({ order, onCancelled }: { order: Order; onCancelled: () => void }) {
  const kind = order.status === "awaiting_deposit" ? "deposit" : "balance";
  const catalog = useCatalogStore((state) => state.catalog);
  const loadCatalog = useCatalogStore((state) => state.load);

  useEffect(() => {
    if (!catalog) void loadCatalog();
  }, [catalog, loadCatalog]);

  const activePayment = order.active_payment ?? null;
  const gateway = activePayment?.provider ?? catalog?.checkout.payment_gateway ?? "manual";
  const isManual = gateway === "manual" || order.payment_method === "instapay" || order.payment_method === "vodafone_cash";
  const availableMethods: PaymentMethod[] = catalog?.checkout.payment_methods?.length
    ? catalog.checkout.payment_methods
    : isManual
      ? ["instapay", "vodafone_cash"]
      : ["card", "wallet"];

  const initialMethod: PaymentMethod = availableMethods.includes(activePayment?.method ?? order.payment_method)
    ? (activePayment?.method ?? order.payment_method)
    : availableMethods[0];

  const [method, setMethod] = useState<PaymentMethod>(initialMethod);
  const [pending, setPending] = useState<"pay" | "proof" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const [transferReference, setTransferReference] = useState(activePayment?.transfer_reference ?? "");
  const [senderPhone, setSenderPhone] = useState(activePayment?.sender_phone ?? order.shipping.phone ?? "");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const manualConfig = catalog?.checkout.manual_payments;
  const hasPendingManualAttempt = isManual && activePayment !== null && activePayment.status === "pending";
  const wasRejected = activePayment !== null && activePayment.status === "failed";

  async function initiatePayment(selectedMethod: PaymentMethod = method) {
    setPending("pay");
    setError(null);
    try {
      const attempt = await ordersApi.pay(order.id, kind, selectedMethod);
      if (attempt.provider === "manual" || isManual) {
        toast.success("Transfer details updated.");
        onCancelled();
      } else {
        window.location.assign(attempt.redirect_url);
      }
    } catch (err) {
      setError(errorMessage(err, "We couldn't start the payment."));
    } finally {
      setPending(null);
    }
  }

  async function submitProof(event: React.FormEvent) {
    event.preventDefault();
    if (!transferReference.trim() || transferReference.trim().length < 3) {
      setError("Please enter your InstaPay or Vodafone Cash transaction reference (at least 3 characters).");
      return;
    }

    setPending("proof");
    setError(null);
    try {
      let paymentId = activePayment?.status === "pending" ? activePayment.id : undefined;
      if (!paymentId) {
        const attempt = await ordersApi.pay(order.id, kind, method);
        paymentId = attempt.id;
      }
      if (!paymentId) {
        throw new Error("Payment reference could not be created.");
      }

      await ordersApi.submitTransferProof(
        order.id,
        paymentId,
        transferReference.trim(),
        senderPhone.trim() || undefined,
        receiptFile,
      );
      setReceiptFile(null);
      toast.success("Transfer details submitted! Our studio will verify and confirm shortly.");
      onCancelled();
    } catch (err) {
      setError(errorMessage(err, "Could not submit transfer proof."));
    } finally {
      setPending(null);
    }
  }

  async function cancel() {
    setPending("cancel");
    setError(null);
    try {
      await ordersApi.cancel(order.id);
      toast.success("Order cancelled.");
      onCancelled();
    } catch (err) {
      setError(errorMessage(err, "We couldn't cancel this order."));
    } finally {
      setPending(null);
      setConfirmCancel(false);
    }
  }

  const activeMethod = hasPendingManualAttempt ? activePayment.method : method;
  const destinationLabel = activeMethod === "vodafone_cash" ? "Vodafone Cash number" : "InstaPay handle";
  const destinationValue =
    activeMethod === "vodafone_cash"
      ? manualConfig?.vodafone_cash_number || "01000000000"
      : manualConfig?.instapay_handle || "giftopia@instapay";

  return (
    <section aria-labelledby="pay-title" className="flex flex-col gap-5 rounded-2xl border border-primary/30 bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 id="pay-title" className="text-2xl">
          {kind === "deposit" ? "Pay your deposit to start" : "Pay the balance to ship"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {kind === "deposit"
            ? "Transfer the deposit and submit your reference. We reserve your workshop slot once verified."
            : "Your piece is packed and ready. Transfer the remaining balance to schedule delivery."}
        </p>
        {kind === "deposit" && order.deposit_expires_at && (
          <p className="text-xs text-bronze">Hold expires {formatDate(order.deposit_expires_at)}</p>
        )}
      </div>

      {wasRejected && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
          <strong>Previous transfer could not be verified:</strong>{" "}
          {activePayment.failure_reason ?? "Please verify the reference and try again."}
        </div>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Payment method</legend>
        <div className="grid grid-cols-2 gap-2">
          {availableMethods.map((value) => {
            const meta = ALL_METHODS[value];
            const Icon = meta.icon;
            return (
              <label
                key={value}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  method === value ? "border-primary bg-accent font-medium" : "border-border hover:bg-secondary",
                )}
              >
                <input
                  type="radio"
                  name="method"
                  value={value}
                  checked={method === value}
                  onChange={() => {
                    setMethod(value);
                    if (isManual && hasPendingManualAttempt && activePayment.method !== value) {
                      void initiatePayment(value);
                    }
                  }}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-4" />
                {meta.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      {isManual ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5 rounded-xl bg-muted/50 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-bronze">Transfer instructions</p>
            <CopyableDetail label="Exact amount to transfer" value={formatEgp(order.payment_summary.due_now)} />
            <CopyableDetail label={destinationLabel} value={destinationValue} />
            <CopyableDetail label="Order reference (include in transfer note)" value={order.order_number} />
            {manualConfig?.recipient_name && (
              <p className="text-xs text-muted-foreground">
                Recipient: <strong className="text-foreground">{manualConfig.recipient_name}</strong>
              </p>
            )}
          </div>

          {hasPendingManualAttempt && activePayment.transfer_submitted_at && (
            <div className="flex flex-col gap-2 rounded-xl border border-sage/30 bg-sage/10 p-3.5 text-sm">
              <div className="flex items-center gap-2 font-medium text-foreground">
                <CheckCircle2 className="size-4 text-sage" />
                Transfer reference submitted — awaiting studio verification
              </div>
              <p className="text-xs text-muted-foreground">
                Reference: <strong className="text-foreground">{activePayment.transfer_reference}</strong>
                {activePayment.sender_phone ? ` · Sender: ${activePayment.sender_phone}` : ""}
              </p>
              {activePayment.receipt_url && (
                <div className="mt-1 size-24 overflow-hidden rounded-lg border border-border">
                  <AuthenticatedImage
                    src={activePayment.receipt_url}
                    alt="Submitted transfer receipt"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </div>
          )}

          <form onSubmit={submitProof} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="transfer_reference">Transaction / reference number</Label>
              <Input
                id="transfer_reference"
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                placeholder="e.g. IPN-12345678 or last 6 digits"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sender_phone">Sender phone or InstaPay handle (optional)</Label>
              <Input
                id="sender_phone"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="010..."
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="transfer_receipt">Transfer screenshot (optional, max 5 MB)</Label>
              <label
                htmlFor="transfer_receipt"
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-input bg-background px-3.5 py-2.5 text-sm text-muted-foreground hover:bg-muted/50"
              >
                <span className="truncate">{receiptFile ? receiptFile.name : "Choose receipt image (PNG/JPG/WebP)"}</span>
                <Upload className="size-4 shrink-0" />
                <input
                  id="transfer_receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (file && file.size > 5 * 1024 * 1024) {
                      toast.error("Receipt screenshot must be under 5 MB.");
                      return;
                    }
                    setReceiptFile(file);
                  }}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" disabled={pending !== null}>
              {pending === "proof"
                ? "Submitting…"
                : hasPendingManualAttempt && activePayment.transfer_submitted_at
                  ? "Update transfer proof"
                  : `Submit transfer proof (${formatEgp(order.payment_summary.due_now)})`}
            </Button>
          </form>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button size="lg" onClick={() => void initiatePayment()} disabled={pending !== null}>
            {pending === "pay" ? "Redirecting…" : `Pay ${formatEgp(order.payment_summary.due_now)}`}
          </Button>
        </>
      )}

      {kind === "deposit" &&
        (confirmCancel ? (
          <div className="flex flex-col gap-2 rounded-xl bg-muted p-3 text-sm">
            <p>Cancel this order? This can&apos;t be undone.</p>
            <div className="flex gap-2">
              <Button variant="destructive" size="sm" onClick={cancel} disabled={pending !== null}>
                {pending === "cancel" ? "Cancelling…" : "Yes, cancel"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)}>
                Keep order
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" size="sm" className="self-center" onClick={() => setConfirmCancel(true)}>
            Cancel order
          </Button>
        ))}
    </section>
  );
}
