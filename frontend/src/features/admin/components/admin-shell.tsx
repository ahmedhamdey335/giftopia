"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/features/auth/auth-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Workshop", icon: ClipboardList, adminOnly: false },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, adminOnly: false },
  { href: "/admin/refunds", label: "Refunds", icon: ShieldAlert, adminOnly: false },
  { href: "/admin/catalog", label: "Catalog", icon: Layers, adminOnly: false },
  { href: "/admin/calendar", label: "Calendar", icon: CalendarDays, adminOnly: false },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, adminOnly: true },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-bronze">
            {isAdmin ? "Admin & Workshop" : "Workshop Producer"}
          </p>
          <h1 className="mt-1 text-3xl font-display sm:text-4xl">Studio operations</h1>
        </div>

        <nav aria-label="Admin sections" className="flex flex-wrap gap-1.5">
          {visibleItems.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary",
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      {children}
    </div>
  );
}
