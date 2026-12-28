import { apiFetch, apiRequest } from "@/lib/api/client";
import { API_URL } from "@/lib/config";
import { tokenStorage } from "@/lib/api/token-storage";
import type {
  AdminPaymentItem,
  AdminRefundItem,
  BlackoutDate,
  CalendarDay,
  CatalogRecord,
  CatalogResourceType,
  EstimatesReport,
  OverviewReport,
  PaginationMeta,
  ProductionBatch,
  ProductionCard,
  ProductionQueueItem,
} from "./types";

export const adminApi = {
  // ---- Production sheets ----
  listProductionSheets: (params: { view?: string; q?: string; page?: number } = {}) =>
    apiFetch<{ items: ProductionQueueItem[]; pagination: PaginationMeta }>("/admin/production-sheets", {
      auth: "required",
      query: params,
    }),

  listBatches: () =>
    apiFetch<{ batches: ProductionBatch[] }>("/admin/production-sheets/batches", { auth: "required" }),

  getProductionSheet: (itemId: number) =>
    apiFetch<ProductionCard>(`/admin/production-sheets/${itemId}`, { auth: "required" }),

  updateChecklist: (
    itemId: number,
    checks: { steps?: Record<string, boolean>; materials?: Record<string, boolean> },
  ) =>
    apiFetch<ProductionCard>(`/admin/production-sheets/${itemId}/checklist`, {
      method: "PATCH",
      auth: "required",
      body: { checks },
    }),

  transitionItem: (
    itemId: number,
    payload: {
      to: string;
      note?: string;
      override?: boolean;
      actual_labor_minutes?: number;
      courier_name?: string;
      courier_phone?: string;
      courier_reference?: string;
    },
  ) =>
    apiFetch<ProductionCard>(`/admin/order-items/${itemId}/transition`, {
      method: "POST",
      auth: "required",
      body: payload,
    }),

  setAttention: (itemId: number, note: string) =>
    apiFetch<{ needs_attention: boolean; attention_note: string }>(`/admin/order-items/${itemId}/attention`, {
      method: "POST",
      auth: "required",
      body: { note },
    }),

  clearAttention: (itemId: number) =>
    apiFetch<{ needs_attention: boolean }>(`/admin/order-items/${itemId}/attention`, {
      method: "DELETE",
      auth: "required",
    }),

  uploadQcPhotos: async (itemId: number, files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append("files[]", file));
    const { data } = await apiRequest<{ items: Array<{ id: string; file_url: string }> }>(
      `/admin/order-items/${itemId}/qc-photos`,
      {
        method: "POST",
        auth: "required",
        body: form,
        timeoutMs: 60_000,
      },
    );
    return data.items;
  },

  reviseProof: (itemId: number, text: string, note?: string) =>
    apiFetch<{ id: number; version: number; status: string }>(`/admin/order-items/${itemId}/proof/revise`, {
      method: "POST",
      auth: "required",
      body: { text, note: note?.trim() ? note.trim() : null },
    }),

  openPrintableSheet: async (itemId: number) => {
    const token = tokenStorage.get();
    const res = await fetch(`${API_URL}/admin/production-sheets/${itemId}/print`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "omit",
    });
    if (!res.ok) throw new Error("Could not load printable production sheet.");
    const html = await res.text();
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  },

  // ---- Manual Payment Verification ----
  listPayments: (params: { status?: string; kind?: string; page?: number } = {}) =>
    apiFetch<{ items: AdminPaymentItem[]; pagination: PaginationMeta }>("/admin/payments", {
      auth: "required",
      query: params,
    }),

  confirmPayment: (paymentId: number, note?: string) =>
    apiFetch<AdminPaymentItem>(`/admin/payments/${paymentId}/confirm`, {
      method: "POST",
      auth: "required",
      body: { note: note?.trim() ? note.trim() : null },
    }),

  rejectPayment: (paymentId: number, reason: string) =>
    apiFetch<AdminPaymentItem>(`/admin/payments/${paymentId}/reject`, {
      method: "POST",
      auth: "required",
      body: { reason },
    }),

  // ---- Refund Requests ----
  listRefunds: (params: { status?: string; page?: number } = {}) =>
    apiFetch<{ items: AdminRefundItem[]; pagination: PaginationMeta }>("/admin/refund-requests", {
      auth: "required",
      query: params,
    }),

  approveRefund: (refundId: number, payload: { approved_amount?: number; note?: string }) =>
    apiFetch<AdminRefundItem>(`/admin/refund-requests/${refundId}/approve`, {
      method: "POST",
      auth: "required",
      body: payload,
    }),

  rejectRefund: (refundId: number, note: string) =>
    apiFetch<AdminRefundItem>(`/admin/refund-requests/${refundId}/reject`, {
      method: "POST",
      auth: "required",
      body: { note },
    }),

  // ---- Catalog Management ----
  listCatalog: (type: CatalogResourceType, page = 1) =>
    apiFetch<{ items: CatalogRecord[]; pagination: PaginationMeta }>(`/admin/catalog/${type}`, {
      auth: "required",
      query: { page },
    }),

  createCatalogItem: (type: CatalogResourceType, payload: Record<string, unknown>) =>
    apiFetch<CatalogRecord>(`/admin/catalog/${type}`, {
      method: "POST",
      auth: "required",
      body: payload,
    }),

  updateCatalogItem: (type: CatalogResourceType, id: number, payload: Record<string, unknown>) =>
    apiFetch<CatalogRecord>(`/admin/catalog/${type}/${id}`, {
      method: "PATCH",
      auth: "required",
      body: payload,
    }),

  deleteCatalogItem: (type: CatalogResourceType, id: number) =>
    apiFetch<null>(`/admin/catalog/${type}/${id}`, {
      method: "DELETE",
      auth: "required",
    }),

  toggleCatalogAvailability: (
    type: CatalogResourceType,
    id: number,
    field: "is_active" | "is_available",
    value: boolean,
  ) =>
    apiFetch<CatalogRecord>(`/admin/catalog/${type}/${id}/availability`, {
      method: "PATCH",
      auth: "required",
      body: { [field]: value },
    }),

  // ---- Calendar & Blackout Dates ----
  getCalendar: (from: string, to: string) =>
    apiFetch<{ days: CalendarDay[]; blackouts: Array<{ date: string; reason: string | null }> }>("/admin/calendar", {
      auth: "required",
      query: { from, to },
    }),

  listBlackouts: () =>
    apiFetch<{ items: BlackoutDate[] }>("/admin/blackout-dates", { auth: "required" }),

  createBlackout: (date: string, reason: string) =>
    apiFetch<BlackoutDate>("/admin/blackout-dates", {
      method: "POST",
      auth: "required",
      body: { date, reason: reason.trim() || null },
    }),

  deleteBlackout: (id: number) =>
    apiFetch<null>(`/admin/blackout-dates/${id}`, {
      method: "DELETE",
      auth: "required",
    }),

  // ---- Reports (Admin only) ----
  getOverviewReport: (from?: string, to?: string) =>
    apiFetch<OverviewReport>("/admin/reports/overview", {
      auth: "required",
      query: { from, to },
    }),

  getEstimatesReport: (from?: string, to?: string) =>
    apiFetch<EstimatesReport>("/admin/reports/estimates", {
      auth: "required",
      query: { from, to },
    }),
};
