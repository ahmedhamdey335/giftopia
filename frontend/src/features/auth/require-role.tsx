"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "./auth-provider";

type StaffRole = "admin" | "producer";

function RequireRoleContent({
  roles,
  children,
}: {
  roles: StaffRole[];
  children: ReactNode;
}) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "guest") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, router, pathname]);

  if (status === "loading" || status === "guest") {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12" aria-live="polite">
        <div className="h-10 w-56 animate-pulse rounded-lg bg-muted" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (!user || !roles.includes(user.role as StaffRole)) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-20 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="size-7" aria-hidden />
        </span>
        <h1 className="text-3xl font-display">Staff access required</h1>
        <p className="text-sm text-muted-foreground">
          This area is restricted to {roles.join(" / ")} accounts. Your account ({user?.email}) does not have access.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Back to storefront</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireRole({
  roles,
  children,
}: {
  roles: StaffRole[];
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12">Loading…</div>}>
      <RequireRoleContent roles={roles}>{children}</RequireRoleContent>
    </Suspense>
  );
}
