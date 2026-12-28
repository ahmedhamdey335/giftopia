"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/auth-provider";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { formatEgp } from "@/lib/money";
import { cn } from "@/lib/utils";
import { adminApi } from "../admin-api";
import type { CatalogRecord, CatalogResourceType } from "../types";

interface FieldDef {
  key: string;
  label: string;
  kind: "text" | "number" | "piasters" | "boolean" | "select" | "json";
  options?: string[];
  required?: boolean;
  placeholder?: string;
}

interface ResourceConfig {
  type: CatalogResourceType;
  label: string;
  availabilityField?: "is_active" | "is_available";
  fields: FieldDef[];
}

const RESOURCES: ResourceConfig[] = [
  {
    type: "base-items",
    label: "Base items",
    availabilityField: "is_active",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "slug", label: "Slug", kind: "text", required: true, placeholder: "serving-tray" },
      { key: "base_price", label: "Base price (EGP)", kind: "piasters", required: true },
      { key: "piece_count", label: "Piece count", kind: "number", required: true },
      { key: "labor_minutes", label: "Labor minutes", kind: "number", required: true },
      { key: "cure_hours", label: "Cure hours", kind: "number", required: true },
      { key: "max_text_chars", label: "Max text chars", kind: "number", required: true },
      { key: "is_active", label: "Active", kind: "boolean" },
    ],
  },
  {
    type: "molds",
    label: "Molds",
    fields: [
      { key: "base_item_id", label: "Base item ID", kind: "number", required: true },
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "size_label", label: "Size label", kind: "text", required: true, placeholder: "10 cm" },
      { key: "depth_mm", label: "Depth (mm)", kind: "number", required: true },
      { key: "price_delta", label: "Price delta (EGP)", kind: "piasters", required: true },
    ],
  },
  {
    type: "moods",
    label: "Moods",
    availabilityField: "is_active",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      {
        key: "preset_json",
        label: "Preset JSON",
        kind: "json",
        required: true,
        placeholder: '{"technique":"Solid","base_color":"Pearl White","accent_color":null,"insert":null}',
      },
      { key: "is_active", label: "Active", kind: "boolean" },
    ],
  },
  {
    type: "color-swatches",
    label: "Pigments",
    availabilityField: "is_available",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "hex", label: "Hex (#RRGGBB)", kind: "text", required: true, placeholder: "#1B6B6B" },
      { key: "role", label: "Role", kind: "select", options: ["base", "accent"], required: true },
      { key: "price_delta", label: "Price delta (EGP)", kind: "piasters", required: true },
      { key: "is_available", label: "In stock", kind: "boolean" },
    ],
  },
  {
    type: "techniques",
    label: "Techniques",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "price_delta", label: "Price delta (EGP)", kind: "piasters", required: true },
      { key: "labor_minutes", label: "Labor minutes", kind: "number", required: true },
      { key: "requires_accent", label: "Requires accent", kind: "boolean" },
    ],
  },
  {
    type: "inserts",
    label: "Inserts",
    availabilityField: "is_available",
    fields: [
      { key: "type", label: "Type", kind: "select", options: ["flower", "foil", "shell", "glitter"], required: true },
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "color", label: "Color label", kind: "text" },
      { key: "price", label: "Price (EGP)", kind: "piasters", required: true },
      { key: "labor_minutes", label: "Labor minutes", kind: "number", required: true },
      { key: "min_depth_mm", label: "Min depth (mm)", kind: "number", required: true },
      { key: "is_available", label: "In stock", kind: "boolean" },
    ],
  },
  {
    type: "fonts",
    label: "Fonts",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "price_delta", label: "Price delta (EGP)", kind: "piasters", required: true },
    ],
  },
  {
    type: "text-colors",
    label: "Text colors",
    fields: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "price_delta", label: "Price delta (EGP)", kind: "piasters", required: true },
    ],
  },
  {
    type: "option-rules",
    label: "Rules",
    fields: [
      {
        key: "subject_type",
        label: "Subject type",
        kind: "select",
        options: ["base_item", "mold", "mood", "color_swatch", "technique", "insert", "font", "text_color"],
        required: true,
      },
      { key: "subject_id", label: "Subject ID", kind: "number", required: true },
      { key: "rule", label: "Action", kind: "select", options: ["blocks", "requires"], required: true },
      {
        key: "target_type",
        label: "Target type",
        kind: "select",
        options: ["base_item", "mold", "mood", "color_swatch", "technique", "insert", "font", "text_color"],
        required: true,
      },
      { key: "target_id", label: "Target ID", kind: "number", required: true },
      { key: "message", label: "Customer message", kind: "text", required: true },
    ],
  },
];

function formatCellValue(field: FieldDef, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (field.kind === "piasters" && typeof value === "number") return formatEgp(value);
  if (field.kind === "boolean") return value ? "Yes" : "No";
  if (field.kind === "json") return JSON.stringify(value);
  return String(value);
}

export function CatalogManager() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const visibleResources = isAdmin ? RESOURCES : RESOURCES.filter((r) => Boolean(r.availabilityField));

  const [activeType, setActiveType] = useState<CatalogResourceType>(visibleResources[0].type);
  const config = visibleResources.find((r) => r.type === activeType) ?? visibleResources[0];

  const [items, setItems] = useState<CatalogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<CatalogRecord | "new" | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    adminApi
      .listCatalog(config.type)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load catalog items."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [config.type, tick]);

  async function handleToggleAvailability(record: CatalogRecord) {
    if (!config.availabilityField) return;
    const field = config.availabilityField;
    const next = !Boolean(record[field]);
    try {
      await adminApi.toggleCatalogAvailability(config.type, record.id, field, next);
      toast.success(`Updated availability for #${record.id}.`);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, "Could not update availability."));
    }
  }

  async function handleDelete(record: CatalogRecord) {
    if (!confirm(`Delete ${config.label} #${record.id}?`)) return;
    try {
      await adminApi.deleteCatalogItem(config.type, record.id);
      toast.success("Item deleted.");
      reload();
    } catch (err) {
      if (isApiError(err) && err.status === 409) {
        toast.error("Cannot delete: this option is referenced by existing quotes or orders. Deactivate it instead.");
      } else {
        toast.error(errorMessage(err, "Could not delete item."));
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Catalog categories">
          {visibleResources.map((res) => (
            <button
              key={res.type}
              type="button"
              role="tab"
              aria-selected={config.type === res.type}
              onClick={() => {
                setLoading(true);
                setActiveType(res.type);
              }}
              className={cn(
                "min-h-9 rounded-xl border px-3 text-xs font-medium transition-colors sm:text-sm",
                config.type === res.type
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted",
              )}
            >
              {res.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button type="button" size="sm" onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Add {config.label.slice(0, -1).toLowerCase()}
            </Button>
          )}
          <Button type="button" variant="outline" size="icon" aria-label="Refresh catalog" onClick={reload}>
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </div>

      {!isAdmin && (
        <p className="rounded-xl border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
          Producer mode: you can toggle stock availability (`is_active` / `is_available`). Pricing and catalog structure require an admin account.
        </p>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-56 animate-pulse rounded-2xl bg-muted" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-start">ID</th>
                {config.fields.slice(0, 5).map((f) => (
                  <th key={f.key} className="px-4 py-3 text-start">{f.label}</th>
                ))}
                {config.availabilityField && <th className="px-4 py-3 text-start">Status</th>}
                {isAdmin && <th className="px-4 py-3 text-end">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((record) => {
                const availField = config.availabilityField;
                const isAvailable = availField ? Boolean(record[availField]) : true;
                return (
                  <tr key={record.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">#{record.id}</td>
                    {config.fields.slice(0, 5).map((f) => (
                      <td key={f.key} className="max-w-xs truncate px-4 py-3">
                        {f.key === "hex" && typeof record[f.key] === "string" ? (
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="inline-block size-4 rounded-full border border-input"
                              style={{ backgroundColor: String(record[f.key]) }}
                            />
                            {String(record[f.key])}
                          </span>
                        ) : (
                          formatCellValue(f, record[f.key])
                        )}
                      </td>
                    ))}
                    {availField && (
                      <td className="px-4 py-3">
                        <Button
                          type="button"
                          size="sm"
                          variant={isAvailable ? "secondary" : "outline"}
                          onClick={() => void handleToggleAvailability(record)}
                        >
                          {isAvailable ? "Active" : "Paused"}
                        </Button>
                      </td>
                    )}
                    {isAdmin && (
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Button type="button" size="icon" variant="ghost" aria-label="Edit" onClick={() => setEditing(record)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Delete"
                            className="text-destructive hover:bg-destructive/10"
                            onClick={() => void handleDelete(record)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && isAdmin && (
        <CatalogEditorModal
          config={config}
          record={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function CatalogEditorModal({
  config,
  record,
  onClose,
  onSaved,
}: {
  config: ResourceConfig;
  record: CatalogRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<string, string | boolean>>(() => {
    const initial: Record<string, string | boolean> = {};
    for (const field of config.fields) {
      const existing = record?.[field.key];
      if (field.kind === "boolean") {
        initial[field.key] = existing !== undefined ? Boolean(existing) : true;
      } else if (field.kind === "piasters") {
        initial[field.key] = typeof existing === "number" ? String(existing / 100) : "0";
      } else if (field.kind === "json") {
        initial[field.key] = existing ? JSON.stringify(existing, null, 2) : field.placeholder ?? "{}";
      } else if (field.kind === "select") {
        initial[field.key] = existing ? String(existing) : (field.options?.[0] ?? "");
      } else {
        initial[field.key] = existing !== undefined && existing !== null ? String(existing) : "";
      }
    }
    return initial;
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = {};
    for (const field of config.fields) {
      const raw = values[field.key];
      if (field.kind === "boolean") {
        payload[field.key] = Boolean(raw);
      } else if (field.kind === "piasters") {
        const num = Math.round(Number(raw) * 100);
        if (!Number.isFinite(num) || num < 0) {
          toast.error(`Invalid EGP amount for ${field.label}.`);
          return;
        }
        payload[field.key] = num;
      } else if (field.kind === "number") {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          toast.error(`Invalid number for ${field.label}.`);
          return;
        }
        payload[field.key] = num;
      } else if (field.kind === "json") {
        try {
          payload[field.key] = JSON.parse(String(raw));
        } catch {
          toast.error(`Invalid JSON in ${field.label}.`);
          return;
        }
      } else {
        const text = String(raw).trim();
        payload[field.key] = text === "" && !field.required ? null : text;
      }
    }

    setSaving(true);
    try {
      if (record) {
        await adminApi.updateCatalogItem(config.type, record.id, payload);
        toast.success("Catalog item updated.");
      } else {
        await adminApi.createCatalogItem(config.type, payload);
        toast.success("Catalog item created.");
      }
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err, "Could not save catalog item."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="catalog-editor-title" className="text-2xl font-display">
            {record ? `Edit ${config.label} #${record.id}` : `New ${config.label}`}
          </h2>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-4 flex flex-col gap-3.5">
          {config.fields.map((field) => (
            <div key={field.key} className="flex flex-col gap-1.5">
              {field.kind === "boolean" ? (
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(values[field.key])}
                    onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.checked }))}
                  />
                  {field.label}
                </label>
              ) : (
                <>
                  <Label htmlFor={`cat-${field.key}`}>{field.label}</Label>
                  {field.kind === "select" ? (
                    <select
                      id={`cat-${field.key}`}
                      value={String(values[field.key] ?? "")}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="h-11 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : field.kind === "json" ? (
                    <textarea
                      id={`cat-${field.key}`}
                      rows={4}
                      value={String(values[field.key] ?? "")}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full rounded-md border border-input bg-background p-2.5 font-mono text-xs"
                    />
                  ) : (
                    <Input
                      id={`cat-${field.key}`}
                      type={field.kind === "number" || field.kind === "piasters" ? "number" : "text"}
                      step={field.kind === "piasters" || field.key.includes("depth") ? "0.01" : "1"}
                      required={field.required}
                      placeholder={field.placeholder}
                      value={String(values[field.key] ?? "")}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    />
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </div>
  );
}
