import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexCatalog, type Catalog } from "../catalog/types";
import { useCatalogStore } from "../catalog/catalog-store";
import { EMPTY_SELECTIONS } from "../types";
import { useStudioStore } from "../store/studio-store";
import { StudioWizard } from "./studio-wizard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("../hooks/use-studio-validation", () => ({ useStudioValidation: () => undefined }));
vi.mock("../hooks/use-funnel-tracking", () => ({ useFunnelTracking: () => undefined }));

const catalog: Catalog = {
  catalog_version: "test-v1",
  steps: {
    base_items: [
      { id: 2, name: "Letter Keychain", slug: "letter-keychain", base_price: 900, piece_count: 1, labor_minutes: 20, cure_hours: 12, max_text_chars: 1, is_active: true },
      { id: 3, name: "Serving Tray", slug: "serving-tray", base_price: 9500, piece_count: 1, labor_minutes: 90, cure_hours: 48, max_text_chars: 32, is_active: true },
      { id: 4, name: "Plain Piece", slug: "plain-piece", base_price: 500, piece_count: 1, labor_minutes: 10, cure_hours: 12, max_text_chars: 0, is_active: true },
    ],
    molds: [
      { id: 20, base_item_id: 2, name: "Circle Charm", size_label: "4 cm", depth_mm: 6, price_delta: 0 },
      { id: 30, base_item_id: 3, name: "Oval Serving", size_label: "30 x 20 cm", depth_mm: 14, price_delta: 0 },
      { id: 40, base_item_id: 4, name: "Standard", size_label: "5 cm", depth_mm: 5, price_delta: 0 },
    ],
    moods: [],
    colors: { base: [], accent: [] },
    techniques: [],
    inserts: [
      { id: 10, type: "flower", name: "Botanical insert", color: "purple", price: 100, labor_minutes: 5, min_depth_mm: 8, is_available: true },
      { id: 11, type: "shell", name: "Shell", color: null, price: 100, labor_minutes: 5, min_depth_mm: 3, is_available: true },
    ],
    personalization: {
      fonts: [
        { id: 50, name: "Script Flourish", price_delta: 100 },
        { id: 51, name: "Modern Sans", price_delta: 0 },
      ],
      text_colors: [{ id: 60, name: "Gold Leaf", price_delta: 100 }],
    },
  },
  rules: [
    { id: 1, subject_type: "insert", subject_id: 10, rule: "blocks", target_type: "base_item", target_id: 2, message: "No botanicals on keychains." },
    { id: 2, subject_type: "font", subject_id: 50, rule: "requires", target_type: "base_item", target_id: 3, message: "Script is for trays." },
  ],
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

beforeEach(() => {
  useCatalogStore.setState({ catalog, index: indexCatalog(catalog), status: "ready", error: null });
  useStudioStore.getState().resetDraft();
  useStudioStore.setState({ hydrated: true, categorySlug: "letter-keychain" });
});

describe("piece-specific Studio controls", () => {
  it("omits catalog-blocked inserts and fonts for a keychain", () => {
    useStudioStore.setState({
      selections: { ...EMPTY_SELECTIONS, baseItemId: 2 },
      currentStep: 4,
      highestStep: 4,
    });
    render(<StudioWizard />);
    expect(screen.queryByText("Botanical insert")).not.toBeInTheDocument();
    expect(screen.getByText("Shell")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Personalize/ }));
    expect(screen.queryByText("Script Flourish")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Personalization text/ })).toHaveAttribute("maxLength", "1");
    expect(screen.getByText(/One letter.*0\/1 characters/)).toBeInTheDocument();
  });

  it("hides text styling when the catalog sets a zero-character limit", () => {
    useStudioStore.setState({
      categorySlug: "plain-piece",
      selections: { ...EMPTY_SELECTIONS, baseItemId: 4 },
      currentStep: 5,
      highestStep: 5,
    });
    render(<StudioWizard />);
    expect(screen.getByText("This piece is not personalized with text.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Personalization text")).not.toBeInTheDocument();
    expect(screen.queryByText("Choose a font")).not.toBeInTheDocument();
    expect(screen.queryByText("Choose a text color")).not.toBeInTheDocument();
  });
});
