"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api/errors";
import { adminApi } from "../admin-api";
import type { BlackoutDate, CalendarDay } from "../types";

function isoDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export function CalendarManager() {
  const [from, setFrom] = useState(() => isoDate(0));
  const [to, setTo] = useState(() => isoDate(13));
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [blackouts, setBlackouts] = useState<BlackoutDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newDate, setNewDate] = useState(() => isoDate(1));
  const [newReason, setNewReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    Promise.all([adminApi.getCalendar(from, to), adminApi.listBlackouts()])
      .then(([cal, bo]) => {
        if (!active) return;
        setDays(cal.days);
        setBlackouts(bo.items);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load workshop schedule."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to, tick]);

  const blackoutSet = new Set(blackouts.map((b) => String(b.date).slice(0, 10)));

  async function handleAddBlackout(event: React.FormEvent) {
    event.preventDefault();
    if (!newDate) return;
    setBusy(true);
    try {
      await adminApi.createBlackout(newDate, newReason);
      setNewReason("");
      toast.success("Blackout date added.");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not add blackout date."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteBlackout(id: number) {
    setBusy(true);
    try {
      await adminApi.deleteBlackout(id);
      toast.success("Blackout date removed.");
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete blackout date."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.9fr]">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-display">Daily capacity load</h2>
            <p className="text-xs text-muted-foreground">Workshop week: Sunday–Thursday (480 min/day default)</p>
          </div>
          <div className="flex items-center gap-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className="w-36" />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className="w-36" />
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-64 animate-pulse rounded-2xl bg-muted" />
        ) : (
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            {days.map((day) => {
              const pct = day.capacity_minutes > 0 ? Math.min(100, Math.round((day.load_minutes / day.capacity_minutes) * 100)) : 0;
              const isBlackout = blackoutSet.has(day.date);
              return (
                <div key={day.date} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-36">
                    <p className="font-medium text-foreground">{day.date}</p>
                    <p className="text-xs text-muted-foreground">
                      {isBlackout ? "Workshop closed (blackout)" : `${day.items.length} scheduled · ${day.items_due.length} due`}
                    </p>
                  </div>
                  <div className="flex flex-1 items-center gap-3 sm:max-w-xs">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={pct >= 90 ? "h-full bg-destructive" : "h-full bg-primary"}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-24 text-end text-xs text-muted-foreground">
                      {day.load_minutes}/{day.capacity_minutes}m
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <aside className="flex flex-col gap-5">
        <form onSubmit={handleAddBlackout} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 text-2xl font-display">
            <CalendarOff className="size-5 text-bronze" /> Blackout dates
          </h2>
          <p className="text-xs text-muted-foreground">Block holidays or maintenance days so new orders skip them.</p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="blackout_date">Date</Label>
            <Input id="blackout_date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="blackout_reason">Reason (optional)</Label>
            <Input id="blackout_reason" value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="e.g. Eid holiday" />
          </div>
          <Button type="submit" disabled={busy}>
            <Plus className="size-4" /> Add blackout date
          </Button>
        </form>

        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="mb-3 text-lg font-display">Scheduled closures</h3>
          {blackouts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No blackout dates configured.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {blackouts.map((bo) => (
                <li key={bo.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-medium">{String(bo.date).slice(0, 10)}</p>
                    {bo.reason && <p className="text-xs text-muted-foreground">{bo.reason}</p>}
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Delete blackout date"
                    className="text-destructive hover:bg-destructive/10"
                    disabled={busy}
                    onClick={() => void handleDeleteBlackout(bo.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
