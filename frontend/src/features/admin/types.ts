export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page?: number;
  total: number;
}

export interface AttentionReason {
  code: string;
  note: string | null;
}

export interface ProductionCard {
  item_id: number;
  order_number: string;
  item_position: { number: number; total: number };
  production_status: string;
  due_date: string;
  flags: {
    personalization: boolean;
    gift: boolean;
    long_cure: boolean;
    overdue: boolean;
    at_risk: boolean;
  };
  look: string | null;
  colors: Record<string, { id?: number; name?: string; hex?: string } | null | undefined>;
  technique: { id?: number; name?: string } | null;
  inserts: Array<{ id?: number; name?: string; type?: string }>;
  text: { value: string; proof_version: number | null } | null;
  customer_note: string | null;
  references: Array<{ id: string; kind: string; url: string }>;
  materials_check: Array<{ key: string; label: string; done: boolean }>;
  steps: Array<{ key: string; label: string; done: boolean }>;
  gift_message: string | null;
  gift_wrap: boolean;
  delivery: {
    recipient_name: string;
    phone: string;
    address_line1: string;
    address_line2: string | null;
    city: string;
    governorate: string;
    courier_name: string | null;
    courier_phone: string | null;
    courier_reference: string | null;
  };
  allowed_next_transitions: string[];
  attention_reasons: AttentionReason[];
}

export interface ProductionQueueItem {
  item_id: number;
  order_number: string;
  production_status: string;
  due_date: string;
  attention_reasons: AttentionReason[];
  card: ProductionCard;
}

export interface ProductionBatch {
  base_color: { id?: number; name?: string; hex?: string } | null;
  mold: { id?: number; name?: string; size_label?: string } | null;
  items: Array<{ item_id: number; order_number: string }>;
}

export interface AdminPaymentItem {
  id: number;
  order_id: number;
  order_number: string | null;
  order_status: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  kind: "deposit" | "balance";
  method: string;
  provider: string;
  reference: string;
  amount: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "cancelled";
  failure_reason: string | null;
  transfer_reference: string | null;
  sender_phone: string | null;
  transfer_submitted_at: string | null;
  verification_note: string | null;
  receipt_url: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface AdminRefundItem {
  id: number;
  order_id: number;
  order_number: string;
  customer_name: string;
  status: "requested" | "approved" | "rejected" | "refunded" | "failed";
  reason: string;
  requested_amount: number;
  approved_amount: number | null;
  decision_note: string | null;
  evidence: Array<{ id: string; url: string }>;
  approved_proofs: Array<{ item_id: number; version: number; text: string }>;
  qc_photos: Array<{ item_id: number; url: string }>;
  created_at: string;
}

export type CatalogResourceType =
  | "base-items"
  | "molds"
  | "moods"
  | "color-swatches"
  | "techniques"
  | "inserts"
  | "fonts"
  | "text-colors"
  | "option-rules";

export type CatalogRecord = Record<string, unknown> & { id: number };

export interface CalendarDay {
  date: string;
  load_minutes: number;
  capacity_minutes: number;
  items_due: number[];
  items: number[];
}

export interface BlackoutDate {
  id: number;
  date: string;
  reason: string | null;
}

export interface OverviewReport {
  period: { from: string; to: string };
  orders_created: number;
  deposit_paid_rate_percent: number;
  proofs_approved_first_version_percent: number;
  proofs_auto_approved_percent: number;
  on_time_rate_percent: number;
  refund_request_rate_percent: number;
  approved_refund_rate_percent: number;
  refund_target_percent: number;
  average_days_from_deposit_to_ready_for_delivery: number;
  funnel: Array<{
    step: number;
    viewed: number;
    completed: number;
    abandoned: number;
    completion_rate_percent: number;
    abandonment_rate_percent: number;
  }>;
}

export interface EstimateGroup {
  id: number;
  name: string;
  sample_count: number;
  estimated_minutes_avg: number;
  actual_minutes_avg: number;
  variance_percent: number;
  suggest_adjustment: boolean;
}

export interface EstimatesReport {
  period: { from: string; to: string };
  minimum_samples: number;
  variance_threshold_percent: number;
  base_items: EstimateGroup[];
  techniques: EstimateGroup[];
}
