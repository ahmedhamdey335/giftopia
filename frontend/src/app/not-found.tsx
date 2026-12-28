import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-24 text-center">
      <p className="text-xs uppercase tracking-[0.25em] text-bronze">404</p>
      <h1 className="text-4xl font-display sm:text-5xl">We couldn&apos;t find that page</h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        The link may have moved or the piece is no longer available. Start fresh from our storefront or studio.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/studio">Open the Studio</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">Back home</Link>
        </Button>
      </div>
    </section>
  );
}
