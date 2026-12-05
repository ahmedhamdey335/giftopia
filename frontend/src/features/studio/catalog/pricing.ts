import type { BaseItem, Catalog } from "./types";

export function startingPrice(catalog: Catalog, item: BaseItem): number {
  const moldPrices = catalog.steps.molds
    .filter((mold) => mold.base_item_id === item.id)
    .map((mold) => mold.price_delta);
  return item.base_price + (moldPrices.length > 0 ? Math.min(...moldPrices) : 0);
}
