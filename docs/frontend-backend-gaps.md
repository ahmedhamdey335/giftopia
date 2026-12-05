# Frontend/backend catalog gaps

The active catalog does not currently include product presentation fields.
The frontend keeps presentation copy and image mapping in
`frontend/src/content/pieces.ts` and uses a branded placeholder when no
accurate image exists. Consider adding `image_url`, `tagline`, and
`display_order` to catalog base items so product presentation can be managed
alongside the catalog. Keep these fields optional until every item has
reviewed content.

Suitable product photos are currently missing for:

- Round coaster set
- Resin bookmark pair
- Single-letter keychain

The existing tray image is suitable for the serving tray. Current keychain
photos depict name/Arabic-letter products and are not used for the single-letter
catalog item.

## Marketing showcase versus active catalog

The homepage showcase includes products that are not active catalog base
items: initial necklaces, phone cases, notebooks, statement keychains, and
name keychains. Those cards are inspiration and lead to the Studio hub; no
catalog items are invented for them.

The “Trays & coasters” showcase card combines two distinct active catalog
pieces, so it also leads to the hub rather than selecting one category. The
owner should decide whether the non-catalog showcase products should become
catalog pieces or should be explicitly labeled as inspiration.
