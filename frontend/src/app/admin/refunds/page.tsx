import type { Metadata } from "next";
import { RefundsDesk } from "@/features/admin/components/refunds-desk";

export const metadata: Metadata = { title: "Refund claims" };

export default function AdminRefundsPage() {
  return <RefundsDesk />;
}
