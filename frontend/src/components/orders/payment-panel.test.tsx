import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentPanel } from "./payment-panel";
import type { Order } from "@/features/orders/orders-api";
import { useCatalogStore } from "@/features/studio/catalog/catalog-store";

const submitTransferProofMock = vi.fn();
const payMock = vi.fn();
const cancelMock = vi.fn();

vi.mock("@/features/orders/orders-api", () => ({
  ordersApi: {
    submitTransferProof: (...args: unknown[]) => submitTransferProofMock(...args),
    pay: (...args: unknown[]) => payMock(...args),
    cancel: (...args: unknown[]) => cancelMock(...args),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const sampleOrder: Order = {
  id: 42,
  order_number: "GFT-2026-0042",
  status: "awaiting_deposit",
  status_label: "Awaiting deposit",
  currency: "EGP",
  subtotal: 50000,
  delivery_fee: 0,
  total: 50000,
  payment_method: "instapay",
  payment_status: "pending",
  ready_by: "2026-05-10",
  deposit_expires_at: "2026-05-02T12:00:00Z",
  active_payment: {
    id: 99,
    kind: "deposit",
    provider: "manual",
    method: "instapay",
    status: "pending",
    amount: 25000,
    reference: "GFT-PAY-99-ABCD",
    transfer_reference: null,
    sender_phone: null,
    transfer_submitted_at: null,
    receipt_url: null,
    redirect_url: null,
    failure_reason: null,
  },
  payment_summary: {
    deposit_amount: 25000,
    balance_amount: 25000,
    amount_paid: 0,
    due_now: 25000,
  },
  shipping: {
    recipient_name: "Nour",
    phone: "01012345678",
    address_line1: "12 Nile St",
    address_line2: null,
    city: "Tanta",
    governorate: "Gharbia",
    postal_code: null,
    country: "EG",
  },
  gift_options: {
    gift_wrap: false,
    gift_message: null,
  },
  items: [],
  created_at: "2026-05-01T12:00:00Z",
};

describe("PaymentPanel (manual flow)", () => {
  beforeEach(() => {
    submitTransferProofMock.mockReset();
    payMock.mockReset();
    cancelMock.mockReset();
    useCatalogStore.setState({
      status: "ready",
      catalog: {
        steps: {
          base_items: [],
          molds: [],
          moods: [],
          colors: { base: [], accent: [] },
          techniques: [],
          inserts: [],
          personalization: { fonts: [], text_colors: [] },
        },
        rules: [],
        expectation_copy_keys: [],
        catalog_version: "test",
        checkout: {
          delivery_cities: ["Tanta"],
          delivery_governorates: ["Gharbia"],
          deposit_percent: 50,
          delivery_fee: 0,
          lead_time_days: 7,
          claim_window_days: 3,
          proof_auto_approve_hours: 48,
          payment_gateway: "manual",
          payment_methods: ["instapay", "vodafone_cash"],
          manual_payments: {
            instapay_handle: "giftopia@instapay",
            vodafone_cash_number: "01099998888",
            recipient_name: "Giftopia Studio",
            whatsapp_number: "",
          },
        },
      },
    });
  });

  it("shows InstaPay instructions and submits transfer proof", async () => {
    submitTransferProofMock.mockResolvedValue({ payment_id: 99, status: "pending" });
    const onUpdated = vi.fn();
    const user = userEvent.setup();

    render(<PaymentPanel order={sampleOrder} onCancelled={onUpdated} />);

    expect(screen.getByText("giftopia@instapay")).toBeInTheDocument();
    expect(screen.getByText("GFT-2026-0042")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/transaction \/ reference number/i), "IPN-987654");
    await user.click(screen.getByRole("button", { name: /submit transfer proof/i }));

    await waitFor(() => {
      expect(submitTransferProofMock).toHaveBeenCalledWith(42, 99, "IPN-987654", "01012345678", null);
    });
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});
