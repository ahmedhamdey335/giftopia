import type { Metadata } from "next";
import { PaymentsDesk } from "@/features/admin/components/payments-desk";

export const metadata: Metadata = { title: "Payment verification" };

export default function AdminPaymentsPage() {
  return <PaymentsDesk />;
}
