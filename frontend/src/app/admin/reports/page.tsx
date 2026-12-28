import type { Metadata } from "next";
import { ReportsDashboard } from "@/features/admin/components/reports-dashboard";
import { RequireRole } from "@/features/auth/require-role";

export const metadata: Metadata = { title: "Reports" };

export default function AdminReportsPage() {
  return (
    <RequireRole roles={["admin"]}>
      <ReportsDashboard />
    </RequireRole>
  );
}
