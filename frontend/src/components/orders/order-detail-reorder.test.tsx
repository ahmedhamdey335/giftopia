import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexCatalog, type Catalog } from "@/features/studio/catalog/types";
import { useCatalogStore } from "@/features/studio/catalog/catalog-store";
import { selectionsToDraft } from "@/features/studio/store/mappers";
import { EMPTY_SELECTIONS, type QuoteSummary, type StudioSelections } from "@/features/studio/types";
import { useStudioStore } from "@/features/studio/store/studio-store";
import { OrderDetail } from "./order-detail";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  useOrder: vi.fn(),
  reorder: vi.fn(),
  toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/features/orders/use-orders", () => ({ useOrder: mocks.useOrder }));
vi.mock("@/features/orders/orders-api", () => ({ ordersApi: { reorder: mocks.reorder } }));
vi.mock("./order-progress", () => ({ OrderProgress: () => null }));
vi.mock("./order-timeline", () => ({ OrderTimeline: () => null }));
vi.mock("./payment-panel", () => ({ PaymentPanel: () => null }));
vi.mock("./proof-card", () => ({ ProofCard: () => null }));
vi.mock("./refund-dialog", () => ({ RefundSection: () => null }));
vi.mock("./status-badge", () => ({ StatusBadge: () => null }));

const catalog: Catalog = {
  catalog_version: "test-v1",
  steps: {
    base_items: [
      { id: 1, name: "Round Coaster Set", slug: "round-coaster-set", base_price: 1000, piece_count: 4, labor_minutes: 30, cure_hours: 24, max_text_chars: 20, is_active: true },
      { id: 2, name: "Letter Keychain", slug: "letter-keychain", base_price: 900, piece_count: 1, labor_minutes: 20, cure_hours: 12, max_text_chars: 1, is_active: true },
    ],
    molds: [],
    moods: [],
    colors: { base: [], accent: [] },
    techniques: [],
    inserts: [],
    personalization: { fonts: [], text_colors: [] },
  },
  rules: [],
  expectation_copy_keys: [],
  checkout: {
    delivery_cities: ["Tanta"],
    delivery_governorates: ["Gharbia"],
    delivery_fee: 5000,
    deposit_percent: 50,
    lead_time_days: 7,
    claim_window_days: 3,
    proof_auto_approve_hours: 48,
  },
};

const order = {
  id: 1,
  order_number: "GT-1",
  status: "confirmed" as const,
  status_label: "Confirmed",
  currency: "EGP",
  subtotal: 1000,
  delivery_fee: 0,
  total: 1000,
  shipping: {
    recipient_name: "Customer",
    phone: "0123456789",
    address_line1: "Main street",
    address_line2: null,
    city: "Tanta",
    governorate: "Gharbia",
    postal_code: null,
    country: "Egypt",
  },
  payment_method: "card" as const,
  payment_status: "paid",
  payment_summary: { deposit_amount: 500, balance_amount: 500, amount_paid: 1000, due_now: 0 },
  ready_by: "2026-11-12T10:00:00Z",
  gift_options: { gift_wrap: false, gift_message: null },
  items: [],
  created_at: "2026-11-01T10:00:00Z",
};

const quote: QuoteSummary = {
  quote_id: "quote-reorder",
  total: 1000,
  ready_at: "2026-11-12T10:00:00Z",
  expires_at: "2026-11-05T22:00:00Z",
  price_breakdown: { items: [], total: 1000, currency: "EGP" },
};

function draftFor(selections: StudioSelections) {
  return selectionsToDraft(selections, "test-v1");
}

beforeEach(() => {
  vi.clearAllMocks();
  useCatalogStore.setState({ catalog, index: indexCatalog(catalog), status: "ready", error: null });
  useStudioStore.getState().resetDraft();
  mocks.useOrder.mockReturnValue({ data: order, error: undefined, isLoading: false, mutate: vi.fn() });
});

describe("order reorder draft replacement", () => {
  it("asks before replacing a different in-progress design", async () => {
    const current: StudioSelections = { ...EMPTY_SELECTIONS, baseItemId: 1, text: "Keep my work" };
    const replacement: StudioSelections = { ...EMPTY_SELECTIONS, baseItemId: 2, text: "A" };
    useStudioStore.setState({ categorySlug: "round-coaster-set", selections: current, currentStep: 3, highestStep: 3 });
    mocks.reorder.mockResolvedValue({ quote, draft: draftFor(replacement) });

    render(<OrderDetail id="1" />);
    fireEvent.click(screen.getByRole("button", { name: "Reorder this piece" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(useStudioStore.getState().selections.text).toBe("Keep my work");
    fireEvent.click(screen.getByRole("button", { name: "Replace and reorder" }));
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith("/studio/letter-keychain"));
    expect(useStudioStore.getState().selections).toEqual(replacement);
    expect(useStudioStore.getState().quote).toEqual(quote);
  });

  it("reorders in one tap when there is no progress to replace", async () => {
    const replacement: StudioSelections = { ...EMPTY_SELECTIONS, baseItemId: 2, text: "A" };
    mocks.reorder.mockResolvedValue({ quote, draft: draftFor(replacement) });

    render(<OrderDetail id="1" />);
    fireEvent.click(screen.getByRole("button", { name: "Reorder this piece" }));

    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith("/studio/letter-keychain"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useStudioStore.getState().selections).toEqual(replacement);
  });
});
