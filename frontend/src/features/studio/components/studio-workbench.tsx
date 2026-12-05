"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { humanizePieceName } from "@/content/pieces";
import { useCatalogStore } from "../catalog/catalog-store";
import { useStudioSession } from "../hooks/use-studio-session";
import { decideEntry, draftSummary } from "../store/selectors";
import { useStudioStore } from "../store/studio-store";
import { studioPath } from "../routes";
import { DraftDecisionDialog } from "./draft-decision-dialog";
import { StudioWizard } from "./studio-wizard";

function WorkbenchLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10" aria-label="Loading the piece workbench">
      <div className="h-10 w-64 animate-pulse rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="h-80 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
      <p className="sr-only" role="status">Loading the piece workbench…</p>
    </div>
  );
}

export function StudioWorkbench({ categorySlug }: { categorySlug: string }) {
  const router = useRouter();
  const session = useStudioSession();
  const catalog = useCatalogStore((state) => state.catalog);
  const index = useCatalogStore((state) => state.index);
  const entryDraft = useStudioStore((state) => state);
  const enterCategory = useStudioStore((state) => state.enterCategory);
  const resetDraft = useStudioStore((state) => state.resetDraft);
  const dismissStaleNotice = useStudioStore((state) => state.dismissStaleNotice);
  const goToStep = useStudioStore((state) => state.goToStep);
  const item = catalog?.steps.base_items.find((baseItem) => baseItem.slug === categorySlug && baseItem.is_active);
  const draft = index ? draftSummary(entryDraft, index) : null;
  const decision = decideEntry(entryDraft, categorySlug);
  const enteredCategory = item !== undefined
    && entryDraft.categorySlug === categorySlug
    && entryDraft.selections.baseItemId === item.id
    && entryDraft.currentStep === 1;
  const entryStatus = !session.ready || !item
    ? "pending"
    : decision === "prompt"
      ? "prompt"
      : decision === "restore" || enteredCategory
        ? "ready"
        : "pending";

  useEffect(() => {
    if (!session.ready || !item || decision !== "enter" || enteredCategory) return;
    enterCategory(categorySlug, item.id);
    goToStep(1);
  }, [
    categorySlug,
    decision,
    enterCategory,
    enteredCategory,
    goToStep,
    item,
    session.ready,
  ]);

  if (!session.ready && !session.error) return <WorkbenchLoading />;

  if (session.error || !catalog || !index) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-3xl font-display">Design your keepsake</h1>
        <p role="alert" className="text-destructive">
          We could not load the studio: {session.error ?? "The catalog is unavailable."}
        </p>
        <Button onClick={() => void session.retry()}>Try again</Button>
      </main>
    );
  }

  if (!item) {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-3xl font-display">Piece not found</h1>
        <p className="text-muted-foreground">
          {humanizePieceName(categorySlug)} is not available in the Studio. Choose one of our current pieces instead.
        </p>
        {entryDraft.staleNotice && entryDraft.staleNotice.length > 0 && (
          <div role="status" className="flex items-start justify-between gap-3 rounded-lg border border-border bg-accent p-3 text-sm">
            Some unavailable choices were removed from your saved design: {entryDraft.staleNotice.join(", ")}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={dismissStaleNotice}
              aria-label="Dismiss unavailable choices notice"
            >
              Dismiss
            </Button>
          </div>
        )}
        <Button asChild><Link href={studioPath()}>Browse all pieces</Link></Button>
      </main>
    );
  }

  if (entryStatus === "pending") return <WorkbenchLoading />;

  if (entryStatus === "prompt" && draft) {
    return (
      <>
        <WorkbenchLoading />
        <DraftDecisionDialog
          mode="switch"
          currentPiece={draft.pieceName}
          currentStep={draft.step}
          nextPiece={item.name}
          onResume={() => router.replace(studioPath(draft.categorySlug))}
          onStartFresh={() => {
            resetDraft();
            enterCategory(categorySlug, item.id);
            goToStep(1);
          }}
        />
      </>
    );
  }

  if (entryStatus === "prompt") {
    return (
      <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
        <h1 className="text-3xl font-display">Unfinished design needs attention</h1>
        <p role="alert" className="text-muted-foreground">
          We kept your saved work, but could not identify its catalog piece. Return to the Studio hub to review it.
        </p>
        <Button asChild><Link href={studioPath()}>Go to the Studio hub</Link></Button>
      </main>
    );
  }

  return (
    <Suspense fallback={<WorkbenchLoading />}>
      <p className="sr-only" role="status" aria-live="polite">
        {decision === "restore" ? "Draft restored" : ""}
      </p>
      <StudioWizard />
    </Suspense>
  );
}
