import type { CatalogIndex } from "./catalog/types";

export function studioPath(categorySlug?: string | null): string {
  return categorySlug ? `/studio/${encodeURIComponent(categorySlug)}` : "/studio";
}

export function categoryFromBaseItem(baseItemId: number | null, index: CatalogIndex | null): string | null {
  return baseItemId === null ? null : index?.baseItems.get(baseItemId)?.slug ?? null;
}
