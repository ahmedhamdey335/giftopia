"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.25em] text-destructive">Something went wrong</p>
      <h1 className="text-4xl font-display">We hit an unexpected snag</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. Your saved studio draft on this device is safe.
      </p>
      <Button type="button" size="lg" onClick={() => reset()}>
        Try again
      </Button>
    </section>
  );
}
