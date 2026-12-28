import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { RequireRole } from "@/features/auth/require-role";

export const metadata: Metadata = {
  title: { default: "Workshop", template: "%s | Workshop | Giftopia" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole roles={["admin", "producer"]}>
      <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10">Loading workshop…</div>}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </RequireRole>
  );
}
