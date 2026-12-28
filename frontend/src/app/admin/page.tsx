import type { Metadata } from "next";
import { ProductionQueue } from "@/features/admin/components/production-queue";

export const metadata: Metadata = { title: "Production queue" };

export default function AdminWorkshopPage() {
  return <ProductionQueue />;
}
