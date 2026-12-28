"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckSquare,
  FileEdit,
  Flag,
  Layers,
  Printer,
  RefreshCw,
  Search,
  Square,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AuthenticatedImage } from "@/components/ui/authenticated-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/features/orders/status";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { adminApi } from "../admin-api";
import type { ProductionBatch, ProductionCard, ProductionQueueItem } from "../types";

type QueueView = "today" | "waiting" | "shipping" | "needs_attention" | "batches";

const VIEWS: Array<{ key: QueueView; label: string }> = [
  { key: "today", label: "Today" },
  { key: "waiting", label: "Awaiting proof" },
  { key: "shipping", label: "Shipping" },
  { key: "needs_attention", label: "Needs attention" },
  { key: "batches", label: "Batches" },
];

const STATUS_LABELS: Record<string, string> = {
  placed: "Placed",
  awaiting_proof: "Awaiting proof",
  ready_to_start: "Ready to start",
  in_production: "In production",
  curing: "Curing",
  qc: "Quality check",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

export function ProductionQueue() {
  const [view, setView] = useState<QueueView>("today");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<ProductionQueueItem[]>([]);
  const [batches, setBatches] = useState<ProductionBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCard, setSelectedCard] = useState<ProductionCard | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;

    const promise =
      view === "batches"
        ? adminApi.listBatches().then((res) => {
            if (!active) return;
            setBatches(res.batches);
            setItems([]);
          })
        : adminApi
            .listProductionSheets({
              view,
              q: search.trim() || undefined,
            })
            .then((res) => {
              if (!active) return;
              setItems(res.items);
            });

    promise
      .then(() => {
        if (!active) return;
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load production queue."));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [view, search, tick]);

  async function openSheet(itemId: number) {
    try {
      const card = await adminApi.getProductionSheet(itemId);
      setSelectedCard(card);
    } catch (err) {
      toast.error(errorMessage(err, "Could not load production sheet."));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Production views">
          {VIEWS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={view === tab.key}
              onClick={() => {
                setLoading(true);
                setView(tab.key);
              }}
              className={cn(
                "min-h-10 rounded-xl border px-3.5 text-sm font-medium transition-colors",
                view === tab.key
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {view !== "batches" && (
            <div className="relative w-full sm:w-64">
              <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setLoading(true);
                  setSearch(e.target.value);
                }}
                placeholder="Order # or customer"
                className="ps-9"
              />
            </div>
          )}
          <Button type="button" variant="outline" size="icon" aria-label="Refresh queue" onClick={reload}>
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-44 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : view === "batches" ? (
        batches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            No ready-to-start items grouped for batch pours right now.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {batches.map((batch, idx) => (
              <div key={idx} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {batch.base_color?.hex && (
                      <span
                        className="size-6 rounded-full border border-input"
                        style={{ backgroundColor: batch.base_color.hex }}
                      />
                    )}
                    <div>
                      <p className="font-medium">{batch.base_color?.name ?? "Unassigned pigment"}</p>
                      <p className="text-xs text-muted-foreground">
                        {batch.mold?.name ?? "Any mold"} {batch.mold?.size_label ? `· ${batch.mold.size_label}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                    <Layers className="size-3.5" /> {batch.items.length} items
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {batch.items.map((item) => (
                    <Button
                      key={item.item_id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void openSheet(item.item_id)}
                    >
                      #{item.order_number}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
          No production items in this view.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((entry) => (
            <button
              key={entry.item_id}
              type="button"
              onClick={() => setSelectedCard(entry.card)}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-start transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-foreground">#{entry.order_number}</p>
                  <p className="text-xs text-muted-foreground">{entry.card.delivery.recipient_name}</p>
                </div>
                <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium">
                  {STATUS_LABELS[entry.production_status] ?? entry.production_status}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {entry.card.look && <span className="rounded-md bg-muted px-2 py-0.5">{entry.card.look}</span>}
                {entry.card.technique?.name && (
                  <span className="rounded-md bg-muted px-2 py-0.5">{entry.card.technique.name}</span>
                )}
                {entry.card.flags.personalization && (
                  <span className="rounded-md bg-accent px-2 py-0.5 text-accent-foreground">Personalized</span>
                )}
                {entry.card.flags.gift && (
                  <span className="rounded-md bg-accent px-2 py-0.5 text-accent-foreground">Gift</span>
                )}
                {entry.attention_reasons.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2 py-0.5 text-destructive">
                    <AlertTriangle className="size-3" /> Attention ({entry.attention_reasons.length})
                  </span>
                )}
              </div>

              <p className="mt-auto text-xs text-muted-foreground">Due {formatDate(entry.due_date)}</p>
            </button>
          ))}
        </div>
      )}

      {selectedCard && (
        <ProductionSheetModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
          onUpdated={(updated) => {
            setSelectedCard(updated);
            reload();
          }}
        />
      )}
    </div>
  );
}

function ProductionSheetModal({
  card,
  onClose,
  onUpdated,
}: {
  card: ProductionCard;
  onClose: () => void;
  onUpdated: (card: ProductionCard) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [laborMinutes, setLaborMinutes] = useState("");
  const [transitionNote, setTransitionNote] = useState("");
  const [courierName, setCourierName] = useState(card.delivery.courier_name ?? "");
  const [courierPhone, setCourierPhone] = useState(card.delivery.courier_phone ?? "");
  const [courierRef, setCourierRef] = useState(card.delivery.courier_reference ?? "");
  const [attentionNote, setAttentionNote] = useState("");
  const [proofText, setProofText] = useState(card.text?.value ?? "");
  const [proofNote, setProofNote] = useState("");

  async function toggleCheck(group: "steps" | "materials", key: string, current: boolean) {
    setBusy(true);
    try {
      const updated = await adminApi.updateChecklist(card.item_id, {
        [group]: { [key]: !current },
      });
      onUpdated(updated);
    } catch (err) {
      toast.error(errorMessage(err, "Could not update checklist."));
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(to: string) {
    setBusy(true);
    try {
      const parsedLabor = laborMinutes.trim() !== "" ? Number.parseInt(laborMinutes, 10) : undefined;
      const updated = await adminApi.transitionItem(card.item_id, {
        to,
        note: transitionNote.trim() || undefined,
        actual_labor_minutes: Number.isFinite(parsedLabor) ? parsedLabor : undefined,
        courier_name: to === "out_for_delivery" ? courierName.trim() || undefined : undefined,
        courier_phone: to === "out_for_delivery" ? courierPhone.trim() || undefined : undefined,
        courier_reference: to === "out_for_delivery" ? courierRef.trim() || undefined : undefined,
      });
      setTransitionNote("");
      toast.success(`Moved item to ${STATUS_LABELS[to] ?? to}.`);
      onUpdated(updated);
    } catch (err) {
      toast.error(errorMessage(err, "Transition blocked — check required prerequisites."));
    } finally {
      setBusy(false);
    }
  }

  async function handleQcUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      await adminApi.uploadQcPhotos(card.item_id, files.slice(0, 3));
      const refreshed = await adminApi.getProductionSheet(card.item_id);
      toast.success("QC photo uploaded.");
      onUpdated(refreshed);
    } catch (err) {
      toast.error(errorMessage(err, "QC photo upload failed."));
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function handleProofRevise(event: React.FormEvent) {
    event.preventDefault();
    if (!proofText.trim()) return;
    setBusy(true);
    try {
      await adminApi.reviseProof(card.item_id, proofText.trim(), proofNote.trim());
      const refreshed = await adminApi.getProductionSheet(card.item_id);
      setProofNote("");
      toast.success("Revised proof sent to customer.");
      onUpdated(refreshed);
    } catch (err) {
      toast.error(errorMessage(err, "Could not publish revised proof."));
    } finally {
      setBusy(false);
    }
  }

  async function handleFlagAttention() {
    if (!attentionNote.trim()) {
      toast.error("Enter a note describing why this item needs attention.");
      return;
    }
    setBusy(true);
    try {
      await adminApi.setAttention(card.item_id, attentionNote.trim());
      const refreshed = await adminApi.getProductionSheet(card.item_id);
      setAttentionNote("");
      toast.success("Attention flag set.");
      onUpdated(refreshed);
    } catch (err) {
      toast.error(errorMessage(err, "Could not flag attention."));
    } finally {
      setBusy(false);
    }
  }

  async function handleClearAttention() {
    setBusy(true);
    try {
      await adminApi.clearAttention(card.item_id);
      const refreshed = await adminApi.getProductionSheet(card.item_id);
      toast.success("Manual attention flag cleared.");
      onUpdated(refreshed);
    } catch (err) {
      toast.error(errorMessage(err, "Could not clear attention flag."));
    } finally {
      setBusy(false);
    }
  }

  const hasOutForDelivery = card.allowed_next_transitions.includes("out_for_delivery");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-bronze">
              Item {card.item_position.number} of {card.item_position.total} · {STATUS_LABELS[card.production_status] ?? card.production_status}
            </p>
            <h2 id="sheet-dialog-title" className="text-3xl font-display">
              #{card.order_number}
            </h2>
            <p className="text-xs text-muted-foreground">
              {card.delivery.recipient_name} · {card.delivery.phone} · Due {formatDate(card.due_date)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void adminApi.openPrintableSheet(card.item_id).catch((e) => toast.error(errorMessage(e)))}
            >
              <Printer className="size-4" /> Print sheet
            </Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Close production sheet" onClick={onClose}>
              <X className="size-5" />
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <section className="rounded-xl border border-border bg-card p-4 text-sm">
              <h3 className="mb-2 text-lg font-display">Craft specs</h3>
              <dl className="space-y-1.5 text-muted-foreground">
                <div><dt className="inline font-medium text-foreground">Mood: </dt><dd className="inline">{card.look ?? "—"}</dd></div>
                <div><dt className="inline font-medium text-foreground">Technique: </dt><dd className="inline">{card.technique?.name ?? "—"}</dd></div>
                <div>
                  <dt className="inline font-medium text-foreground">Inserts: </dt>
                  <dd className="inline">{card.inserts.length > 0 ? card.inserts.map((i) => i.name).join(", ") : "None"}</dd>
                </div>
                {card.text && (
                  <div>
                    <dt className="inline font-medium text-foreground">Approved text (v{card.text.proof_version}): </dt>
                    <dd className="inline">“{card.text.value}”</dd>
                  </div>
                )}
                {card.customer_note && (
                  <div><dt className="inline font-medium text-foreground">Customer note: </dt><dd className="inline">{card.customer_note}</dd></div>
                )}
                {card.gift_wrap && (
                  <div><dt className="inline font-medium text-foreground">Gift wrap: </dt><dd className="inline">Yes {card.gift_message ? `(“${card.gift_message}”)` : ""}</dd></div>
                )}
              </dl>
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-2 text-lg font-display">Materials checklist</h3>
              <ul className="space-y-2">
                {card.materials_check.map((mat) => (
                  <li key={mat.key}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleCheck("materials", mat.key, mat.done)}
                      className="flex items-center gap-2 text-sm text-foreground hover:text-bronze"
                    >
                      {mat.done ? <CheckSquare className="size-4 text-sage" /> : <Square className="size-4 text-muted-foreground" />}
                      <span className={mat.done ? "line-through text-muted-foreground" : ""}>{mat.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-2 text-lg font-display">Bench steps</h3>
              <ul className="space-y-2">
                {card.steps.map((step) => (
                  <li key={step.key}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleCheck("steps", step.key, step.done)}
                      className="flex items-center gap-2 text-sm text-foreground hover:text-bronze"
                    >
                      {step.done ? <CheckSquare className="size-4 text-sage" /> : <Square className="size-4 text-muted-foreground" />}
                      <span className={step.done ? "line-through text-muted-foreground" : ""}>{step.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-card p-4">
              <h3 className="text-lg font-display">Stage transition</h3>
              <div className="grid gap-2">
                <Label htmlFor="labor_minutes">Actual labor minutes (optional)</Label>
                <Input
                  id="labor_minutes"
                  type="number"
                  min={0}
                  value={laborMinutes}
                  onChange={(e) => setLaborMinutes(e.target.value)}
                  placeholder="e.g. 45"
                />
                <Label htmlFor="transition_note">Note (optional)</Label>
                <Input
                  id="transition_note"
                  value={transitionNote}
                  onChange={(e) => setTransitionNote(e.target.value)}
                  placeholder="Workshop note"
                />
              </div>

              {hasOutForDelivery && (
                <div className="grid gap-2 rounded-lg bg-muted/50 p-3">
                  <p className="text-xs font-medium text-bronze">Courier details (for Out for Delivery)</p>
                  <Input value={courierName} onChange={(e) => setCourierName(e.target.value)} placeholder="Courier name" />
                  <Input value={courierPhone} onChange={(e) => setCourierPhone(e.target.value)} placeholder="Courier phone" />
                  <Input value={courierRef} onChange={(e) => setCourierRef(e.target.value)} placeholder="Tracking / reference" />
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {card.allowed_next_transitions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No further automatic transitions available right now.</p>
                ) : (
                  card.allowed_next_transitions.map((target) => (
                    <Button key={target} type="button" size="sm" disabled={busy} onClick={() => void handleTransition(target)}>
                      Move to {STATUS_LABELS[target] ?? target}
                    </Button>
                  ))
                )}
              </div>
            </section>

            <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-display">QC & reference photos</h3>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-secondary">
                  <Camera className="size-3.5" /> Upload QC
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleQcUpload} />
                </label>
              </div>
              {card.references.length === 0 ? (
                <p className="text-xs text-muted-foreground">No reference images attached.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {card.references.map((ref) => (
                    <div key={ref.id} className="relative size-20 overflow-hidden rounded-lg border border-border">
                      <AuthenticatedImage src={ref.url} alt={`${ref.kind} photo`} className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {card.flags.personalization && (
              <form onSubmit={handleProofRevise} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
                <h3 className="flex items-center gap-1.5 text-lg font-display">
                  <FileEdit className="size-4 text-gold" /> Revise digital proof
                </h3>
                <Input value={proofText} onChange={(e) => setProofText(e.target.value)} placeholder="Updated lettering text" />
                <Input value={proofNote} onChange={(e) => setProofNote(e.target.value)} placeholder="Revision note (optional)" />
                <Button type="submit" size="sm" variant="outline" disabled={busy || !proofText.trim()}>
                  Publish revised proof
                </Button>
              </form>
            )}

            <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
              <h3 className="flex items-center gap-1.5 text-lg font-display">
                <Flag className="size-4 text-bronze" /> Attention flags
              </h3>
              {card.attention_reasons.length > 0 && (
                <ul className="space-y-1 text-xs text-destructive">
                  {card.attention_reasons.map((r, i) => (
                    <li key={`${r.code}-${i}`}>
                      <strong>{r.code}</strong>
                      {r.note ? `: ${r.note}` : ""}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input value={attentionNote} onChange={(e) => setAttentionNote(e.target.value)} placeholder="Flag issue note…" />
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void handleFlagAttention()}>
                  Flag
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void handleClearAttention()}>
                  Clear
                </Button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
