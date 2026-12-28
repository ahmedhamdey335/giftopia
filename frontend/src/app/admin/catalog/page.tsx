import type { Metadata } from "next";
import { CatalogManager } from "@/features/admin/components/catalog-manager";

export const metadata: Metadata = { title: "Catalog" };

export default function AdminCatalogPage() {
  return <CatalogManager />;
}
