import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexCatalog, type Catalog } from "../catalog/types";
import { useCatalogStore } from "../catalog/catalog-store";
import { EMPTY_SELECTIONS } from "../types";
import { useStudioStore } from "../store/studio-store";
import { StudioHub } from "./studio-hub";
import { StudioWorkbench } from "./studio-workbench";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn(), push: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("../hooks/use-studio-session", () => ({
  useStudioSession: () => ({ ready: true, loading: false, error: null, retry: vi.fn() }),
}));
vi.mock("./studio-wizard", () => ({
  StudioWizard: () => <div data-testid="studio-wizard">Wizard</div>,
}));

const catalog: Catalog = {
  catalog_version: "test-v1",
  steps: {
    base_items: [
      { id: 1, name: "Round Coaster Set", slug: "round-coaster-set", base_price: 1000, piece_count: 4, labor_minutes: 30, cure_hours: 24, max_text_chars: 20, is_active: true },
      { id: 2, name: "Letter Keychain", slug: "letter-keychain", base_price: 900, piece_count: 1, labor_minutes: 20, cure_hours: 12, max_text_chars: 1, is_active: true },
    ],
    molds: [
      { id: 10, base_item_id: 1, name: "Classic Round", size_label: "9 cm", depth_mm: 8, price_delta: 0 },
      { id: 20, base_item_id: 2, name: "Circle Charm", size_label: "4 cm", depth_mm: 6, price_delta: 0 },
    ],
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

beforeEach(() => {
  router.replace.mockReset();
  router.push.mockReset();
  useCatalogStore.setState({
    catalog,
    index: indexCatalog(catalog),
    status: "ready",
    error: null,
  });
  useStudioStore.getState().resetDraft();
  useStudioStore.setState({ hydrated: true });
});

function setDraft(categorySlug: string, baseItemId: number) {
  useStudioStore.setState({
    categorySlug,
    selections: { ...EMPTY_SELECTIONS, baseItemId, moldId: 10, text: "Gift" },
    currentStep: 3,
    highestStep: 3,
    savedAt: "2026-11-05T10:00:00.000Z",
  });
}

describe("Studio hub", () => {
  it("only shows a resume card when the draft has progress", () => {
    render(<StudioHub />);
    expect(screen.queryByText("Resume your design in progress")).not.toBeInTheDocument();

    act(() => setDraft("round-coaster-set", 1));
    expect(screen.getByText("Resume your design in progress")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue designing" })).toHaveAttribute("href", "/studio/round-coaster-set");
  });

  it("requires an explicit choice before discarding a draft", () => {
    setDraft("round-coaster-set", 1);
    render(<StudioHub />);
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(useStudioStore.getState().selections.text).toBe("Gift");
    fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
    expect(useStudioStore.getState().categorySlug).toBeNull();
    expect(useStudioStore.getState().selections).toEqual(EMPTY_SELECTIONS);
  });
});

describe("Studio workbench entry", () => {
  it("silently restores a draft for the same category", async () => {
    setDraft("round-coaster-set", 1);
    render(<StudioWorkbench categorySlug="round-coaster-set" />);
    expect(await screen.findByTestId("studio-wizard")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Draft restored");
  });

  it("keeps the existing draft on Escape and resumes its category", async () => {
    setDraft("round-coaster-set", 1);
    render(<StudioWorkbench categorySlug="letter-keychain" />);
    const dialog = await screen.findByRole("dialog");
    expect(screen.queryByTestId("studio-wizard")).not.toBeInTheDocument();
    expect(useStudioStore.getState().selections.text).toBe("Gift");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/studio/round-coaster-set"));
    expect(useStudioStore.getState().selections.text).toBe("Gift");
  });

  it("starts a clean design only after the customer confirms", async () => {
    setDraft("round-coaster-set", 1);
    render(<StudioWorkbench categorySlug="letter-keychain" />);
    fireEvent.click(await screen.findByRole("button", { name: "Start fresh with Letter Keychain" }));
    expect(await screen.findByTestId("studio-wizard")).toBeInTheDocument();
    expect(useStudioStore.getState()).toMatchObject({
      categorySlug: "letter-keychain",
      currentStep: 1,
      selections: { baseItemId: 2, moldId: null, text: "" },
    });
  });

  it("shows a friendly not-found state for an unknown category slug", () => {
    render(<StudioWorkbench categorySlug="unknown-piece" />);
    expect(screen.getByRole("heading", { name: "Piece not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all pieces" })).toHaveAttribute("href", "/studio");
  });
});
