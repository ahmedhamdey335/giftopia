# Studio hub and workbench

The Studio uses two levels:

- `/studio` is the hub. It shows a resumable in-progress design, then cards for
  active catalog base items.
- `/studio/<category-slug>` is the workbench for exactly one catalog base item.
  The slug is the catalog item's `slug`, not a broad product family.

The workbench's six funnel step numbers remain unchanged. Step 1 is **Shape &
mold**; the piece is supplied by the URL. The hub does not mount validation or
funnel tracking hooks.

## Entry decision

| Draft state | Route category | Result |
|---|---|---|
| No progress, including a draft with only a selected base item | Any active category | Enter at step 1 and set the route's piece |
| Progress belongs to this category | Same category | Restore saved selections and step; announce “Draft restored” |
| Progress belongs to another category | Different category | Ask whether to resume the old piece or explicitly start fresh with the requested piece |

Progress means a selected mold, mood, technique, color, insert, font, text,
note, inspiration upload, or an existing quote. The base item by itself is not
progress. Closing or escaping the switch dialog resumes the existing draft;
only the explicit **Start fresh** choice replaces it.

The local persisted Zustand state stores `categorySlug` alongside the numeric
`selections.baseItemId`. The slug supports routing; the numeric ID remains the
API identity. The API's `DraftV1` contract does not include `categorySlug`.
Legacy local/API drafts resolve their category from `baseItemId` after the
catalog loads. A base item no longer present in the active catalog is pruned
and surfaced through the stale-draft notice.

## Catalog-driven tailoring

Available choices are derived from the catalog's `rules`:

- A `blocks` rule targeting the current `base_item` hides the rule's subject.
- A `requires` rule targeting a different `base_item` hides the subject.
- Rules involving a later choice remain visible and are disabled with the
  server-provided explanation when validation reports them as blocked.
- If catalog refresh makes a saved choice hidden or unavailable, the choice is
  removed only with a visible stale-draft notice.

The base item's `max_text_chars` controls personalization. A zero limit hides
the text/font/text-color controls while retaining the maker note; a one-letter
limit uses one-letter copy and a one-character counter; other limits show a
live counter. Piece-specific step introductions and any suitable photo live
in `src/content/pieces.ts`; unknown slugs use a humanized name and a branded
placeholder.

## Adding a catalog piece

1. Add and activate the base item, molds, and compatibility rules through the
   catalog administration process. The catalog must provide a stable `slug`,
   `base_price`, `piece_count`, `max_text_chars`, active molds, `size_label`s,
   and rules.
2. Add the slug to `src/content/pieces.ts` with a concise tagline and useful
   alt text. Use an existing image only if it genuinely depicts the piece;
   otherwise set `image` to `null` and let the branded placeholder render.
3. Optionally add per-step intro copy. Do not tailor behavior using slug
   checks; behavior must follow catalog fields and rules.
4. Add or update tests for entry, pricing, and any catalog rules introduced.

The hub's “From” price is the base price plus the cheapest mold price delta.
Amounts are API piasters and are formatted with `formatEgp`.
