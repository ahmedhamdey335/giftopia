import type { Catalog, CatalogIndex, ColorSwatch, Insert, Mood, PricedOption, Technique } from "../catalog/types";
import { STEPS, type StepId } from "../steps";
import type { QuoteSummary, StudioSelections, ValidationResult } from "../types";

export interface DraftState {
  categorySlug: string | null;
  selections: StudioSelections;
  currentStep: StepId;
  quote: QuoteSummary | null;
  savedAt?: string | null;
}

export interface DraftSummary {
  categorySlug: string;
  pieceName: string;
  step: StepId;
  stepTitle: string;
  savedAt: string | null;
}

export function hasProgress(state: Pick<DraftState, "selections" | "quote">): boolean {
  const selections = state.selections;
  return selections.moldId !== null
    || selections.moodId !== null
    || selections.techniqueId !== null
    || selections.baseColorId !== null
    || selections.accentColorId !== null
    || selections.insertIds.length > 0
    || selections.fontId !== null
    || selections.textColorId !== null
    || selections.text.trim().length > 0
    || selections.note.trim().length > 0
    || selections.inspirationAssetIds.length > 0
    || state.quote !== null;
}

export function decideEntry(draft: DraftState, routeSlug: string): "enter" | "restore" | "prompt" {
  if (!hasProgress(draft)) return "enter";
  return draft.categorySlug === routeSlug ? "restore" : "prompt";
}

export function draftSummary(draft: DraftState, index: CatalogIndex | null): DraftSummary | null {
  const item = draft.selections.baseItemId === null
    ? undefined
    : index?.baseItems.get(draft.selections.baseItemId);
  const categorySlug = draft.categorySlug ?? item?.slug;
  if (!categorySlug || !item) return null;
  return {
    categorySlug,
    pieceName: item.name,
    step: draft.currentStep,
    stepTitle: STEPS[draft.currentStep - 1].title,
    savedAt: draft.savedAt ?? null,
  };
}

export interface AvailableOptions {
  moods: Mood[];
  techniques: Technique[];
  baseColors: ColorSwatch[];
  accentColors: ColorSwatch[];
  inserts: Insert[];
  fonts: PricedOption[];
  textColors: PricedOption[];
}

function optionKey(type: string, id: number): string {
  return `${type}:${id}`;
}

/** Removes options that catalog rules make impossible for the selected base item. */
export function optionsAvailableFor(catalog: Catalog, baseItemId: number): AvailableOptions {
  const hidden = new Set<string>();
  for (const rule of catalog.rules) {
    const appliesToItem = rule.target_type === "base_item" && (
      (rule.rule === "blocks" && rule.target_id === baseItemId)
      || (rule.rule === "requires" && rule.target_id !== baseItemId)
    );
    if (appliesToItem) hidden.add(optionKey(rule.subject_type, rule.subject_id));
  }
  const isAvailable = (type: string, id: number) => !hidden.has(optionKey(type, id));
  return {
    moods: catalog.steps.moods.filter((option) => isAvailable("mood", option.id)),
    techniques: catalog.steps.techniques.filter((option) => isAvailable("technique", option.id)),
    baseColors: catalog.steps.colors.base.filter((option) => isAvailable("color_swatch", option.id)),
    accentColors: catalog.steps.colors.accent.filter((option) => isAvailable("color_swatch", option.id)),
    inserts: catalog.steps.inserts.filter((option) => isAvailable("insert", option.id)),
    fonts: catalog.steps.personalization.fonts.filter((option) => isAvailable("font", option.id)),
    textColors: catalog.steps.personalization.text_colors.filter((option) => isAvailable("text_color", option.id)),
  };
}

export type StepStatus = "complete" | "incomplete";

/** Local (instant) completeness. The server's strict validation stays the final word at quote time. */
export function getStepStatus(step: StepId, s: StudioSelections, index: CatalogIndex | null): StepStatus {
  switch (step) {
    case 1: {
      if (s.baseItemId === null || s.moldId === null) return "incomplete";
      const mold = index?.molds.get(s.moldId);
      return mold?.base_item_id === s.baseItemId ? "complete" : "incomplete";
    }
    case 2:
      return s.moodId !== null && s.techniqueId !== null ? "complete" : "incomplete";
    case 3: {
      if (s.baseColorId === null) return "incomplete";
      const technique = s.techniqueId !== null ? index?.techniques.get(s.techniqueId) : undefined;
      return technique?.requires_accent && s.accentColorId === null ? "incomplete" : "complete";
    }
    case 4:
      return "complete"; // inserts are optional
    case 5: {
      const text = s.text.trim();
      if (text.length === 0) return "complete"; // personalization is optional
      const max = s.baseItemId !== null ? index?.baseItems.get(s.baseItemId)?.max_text_chars : undefined;
      if (max !== undefined && text.length > max) return "incomplete";
      return s.fontId !== null && s.textColorId !== null ? "complete" : "incomplete";
    }
    case 6:
      return [1, 2, 3, 4, 5].every((id) => getStepStatus(id as StepId, s, index) === "complete")
        ? "complete"
        : "incomplete";
  }
}

export function firstIncompleteStep(s: StudioSelections, index: CatalogIndex | null): StepId | null {
  for (const id of [1, 2, 3, 4, 5] as const) {
    if (getStepStatus(id, s, index) === "incomplete") return id;
  }
  return null;
}

/** Options the server says cannot be combined with the current selection (disable them in the UI). */
export function isOptionBlocked(result: ValidationResult | null, type: string, id: number): string | null {
  const hit = result?.blocked_options.find((option) => option.type === type && option.id === id);
  return hit ? hit.message : null;
}
