"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api/errors";
import { adminApi } from "../admin-api";
import type { EstimateGroup, EstimatesReport, OverviewReport } from "../types";

function firstOfMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const STEP_NAMES = ["1. Base & mold", "2. Mood & tech", "3. Pigments", "4. Inserts", "5. Personalize", "6. Quote"];

export function ReportsDashboard() {
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(todayIso);
  const [overview, setOverview] = useState<OverviewReport | null>(null);
  const [estimates, setEstimates] = useState<EstimatesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([adminApi.getOverviewReport(from, to), adminApi.getEstimatesReport(from, to)])
      .then(([ov, est]) => {
        if (!active) return;
        setOverview(ov);
        setEstimates(est);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load executive reports."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-display">Executive & workshop metrics</h2>
          <p className="text-xs text-muted-foreground">Studio conversion funnel, fulfillment quality, and labor accuracy.</p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={from} onChange={(e) => { setLoading(true); setFrom(e.target.value); }} className="w-36" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" value={to} onChange={(e) => { setLoading(true); setTo(e.target.value); }} className="w-36" />
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading || !overview || !estimates ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Orders created" value={String(overview.orders_created)} />
            <KpiCard label="Deposit paid rate" value={`${overview.deposit_paid_rate_percent}%`} />
            <KpiCard label="On-time delivery rate" value={`${overview.on_time_rate_percent}%`} />
            <KpiCard label="Avg days to ready" value={`${overview.average_days_from_deposit_to_ready_for_delivery}d`} />
            <KpiCard label="1st proof approved" value={`${overview.proofs_approved_first_version_percent}%`} />
            <KpiCard label="Proof auto-approved" value={`${overview.proofs_auto_approved_percent}%`} />
            <KpiCard
              label={`Refund rate (target <${overview.refund_target_percent}%)`}
              value={`${overview.refund_request_rate_percent}%`}
            />
            <KpiCard label="Approved refunds" value={`${overview.approved_refund_rate_percent}%`} />
          </div>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h3 className="mb-4 text-xl font-display">Studio 6-step funnel</h3>
            <div className="space-y-3">
              {overview.funnel.map((step) => (
                <div key={step.step} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                  <span className="w-36 text-sm font-medium">{STEP_NAMES[step.step - 1] ?? `Step ${step.step}`}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${Math.min(100, step.completion_rate_percent)}%` }}
                    />
                  </div>
                  <span className="w-56 text-end text-xs text-muted-foreground">
                    {step.viewed} viewed · {step.completed} done ({step.completion_rate_percent}%)
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <EstimateTable title="Labor accuracy by base item" groups={estimates.base_items} />
            <EstimateTable title="Labor accuracy by technique" groups={estimates.techniques} />
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-display text-foreground">{value}</p>
    </div>
  );
}

function EstimateTable({ title, groups }: { title: string; groups: EstimateGroup[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h3 className="mb-3 text-xl font-display">{title}</h3>
      {groups.length === 0 ? (
        <p className="text-xs text-muted-foreground">No completed labor logs recorded in this period.</p>
      ) : (
        <table className="w-full text-start text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="py-2 text-start">Name</th>
              <th className="py-2 text-end">Samples</th>
              <th className="py-2 text-end">Est / Actual</th>
              <th className="py-2 text-end">Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {groups.map((g) => (
              <tr key={g.id}>
                <td className="py-2.5 font-medium">{g.name}</td>
                <td className="py-2.5 text-end text-muted-foreground">{g.sample_count}</td>
                <td className="py-2.5 text-end text-muted-foreground">
                  {g.estimated_minutes_avg}m / {g.actual_minutes_avg}m
                </td>
                <td className="py-2.5 text-end">
                  <span className={g.suggest_adjustment ? "inline-flex items-center gap-1 font-medium text-destructive" : "text-muted-foreground"}>
                    {g.suggest_adjustment && <AlertTriangle className="size-3.5" />}
                    {g.variance_percent > 0 ? `+${g.variance_percent}%` : `${g.variance_percent}%`}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
