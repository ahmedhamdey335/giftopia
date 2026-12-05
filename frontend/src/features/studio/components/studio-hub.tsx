"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { pieceContent } from "@/content/pieces";
import { formatEgp } from "@/lib/money";
import { startingPrice } from "../catalog/pricing";
import { useCatalogStore } from "../catalog/catalog-store";
import { useStudioSession } from "../hooks/use-studio-session";
import { draftSummary, hasProgress } from "../store/selectors";
import { useStudioStore } from "../store/studio-store";
import { studioPath } from "../routes";
import { DraftDecisionDialog } from "./draft-decision-dialog";

function StudioHubSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10" aria-label="Loading the Studio">
      <div className="h-10 w-64 animate-pulse rounded bg-muted" />
      <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3].map((item) => <div key={item} className="h-80 animate-pulse rounded-2xl bg-muted" />)}
      </div>
      <p className="sr-only" role="status">Loading the Studio…</p>
    </div>
  );
}

function timeSince(savedAt: string | null): string {
  if (!savedAt) return "Saved on this device";
  const timestamp = new Date(savedAt).getTime();
  if (!Number.isFinite(timestamp)) return "Saved on this device";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "Saved just now";
  if (minutes < 60) return `Saved ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Saved ${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `Saved ${days} day${days === 1 ? "" : "s"} ago`;
}

export function StudioHub() {
  const session = useStudioSession();
  const catalog = useCatalogStore((state) => state.catalog);
  const index = useCatalogStore((state) => state.index);
  const draft = useStudioStore((state) => state);
  const resetDraft = useStudioStore((state) => state.resetDraft);
  const dismissStaleNotice = useStudioStore((state) => state.dismissStaleNotice);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const summary = index ? draftSummary(draft, index) : null;
  const showResume = hasProgress(draft) && summary !== null;

  if (!session.ready && !session.error) return <StudioHubSkeleton />;

  if (session.error || !catalog || !index) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-4xl font-display">The Studio</h1>
        <p role="alert" className="text-destructive">
          We could not load the catalog: {session.error ?? "The catalog is unavailable."}
        </p>
        <Button onClick={() => void session.retry()}>Try again</Button>
      </main>
    );
  }

  const items = catalog.steps.base_items.filter((item) => item.is_active);

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6 lg:py-14">
      <header className="space-y-2">
        <p className="text-sm uppercase tracking-[0.2em] text-bronze">The design studio</p>
        <h1 className="text-4xl font-display sm:text-5xl">Choose a piece to make yours</h1>
        <p className="max-w-2xl text-muted-foreground">
          Start with one of our pieces, then choose its shape, colors, and finishing details.
        </p>
      </header>

      {draft.staleNotice && draft.staleNotice.length > 0 && (
        <div role="status" className="flex items-start justify-between gap-4 rounded-lg border border-border bg-accent p-4 text-sm">
          <p>Some unavailable choices were removed from your saved design: {draft.staleNotice.join(", ")}.</p>
          <Button variant="ghost" size="sm" onClick={dismissStaleNotice} aria-label="Dismiss unavailable choices notice">
            Dismiss
          </Button>
        </div>
      )}

      {showResume && summary && (
        <section className="rounded-2xl border border-primary/30 bg-secondary/60 p-5 sm:p-7" aria-labelledby="resume-heading">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-medium text-bronze">Design in progress</p>
              <h2 id="resume-heading" className="text-2xl font-display">Resume your design in progress</h2>
              <p className="font-medium">{summary.pieceName}</p>
              <p className="text-sm text-muted-foreground">
                Step {summary.step} of 6 ({summary.stepTitle}) · {timeSince(summary.savedAt)}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={studioPath(summary.categorySlug)}>Continue designing</Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => setConfirmDiscard(true)}>
                Start over
              </Button>
            </div>
          </div>
        </section>
      )}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
          There are no pieces available right now. Please check back soon.
        </p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Available pieces">
          {items.map((item) => {
            const content = pieceContent(item.slug);
            const molds = catalog.steps.molds.filter((mold) => mold.base_item_id === item.id);
            const sizes = [...new Set(molds.map((mold) => mold.size_label).filter((size): size is string => Boolean(size)))]
              .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
            const sizeRange = sizes.length === 0
              ? "Size details coming soon"
              : sizes.length === 1
                ? sizes[0]
                : `${sizes[0]} – ${sizes[sizes.length - 1]}`;

            return (
              <li key={item.id}>
                <Link
                  href={studioPath(item.slug)}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    {content.image ? (
                      <Image
                        src={content.image}
                        alt={content.alt}
                        fill
                        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                        className="object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/15 via-secondary to-accent p-6 text-center">
                        <span className="font-display text-2xl text-foreground">{item.name}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <p className="text-sm text-bronze">{content.tagline}</p>
                    <h2 className="text-2xl font-display">{item.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      From {formatEgp(startingPrice(catalog, item))} · {sizeRange} · {item.piece_count}{" "}
                      {item.piece_count === 1 ? "piece" : "pieces"}
                    </p>
                    <span className="mt-2 inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 group-hover:underline">
                      Customize this piece
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {confirmDiscard && summary && (
        <DraftDecisionDialog
          mode="discard"
          currentPiece={summary.pieceName}
          onCancel={() => setConfirmDiscard(false)}
          onDiscard={() => {
            resetDraft();
            setConfirmDiscard(false);
          }}
        />
      )}
    </main>
  );
}
