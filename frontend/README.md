# Giftopia frontend

The frontend is a Next.js 16 App Router application. Application code lives in
`src/`; the Laravel backend is a separate project.

## Development and verification

From this directory, install dependencies with `npm ci`, then use:

```sh
npm run dev
npm run lint
npx tsc --noEmit
npm test
npm run build
```

The app uses Next.js Cache Components. Route `params` and `searchParams` are
Promises, and client components that call `useSearchParams` need a Suspense
boundary when prerendered.

## Studio

The `/studio` route is the piece gallery and saved-draft hub. A piece workbench
is available at `/studio/<catalog-slug>`. Draft persistence retains the API's
`DraftV1` payload unchanged; the browser separately stores the catalog slug to
support stable URLs. See [the Studio UX guide](../docs/studio-ux.md) for entry,
restore, switching, and catalog-tailoring behavior.

Studio prices and selections come from the API catalog. Prices are integer
piasters; use the shared `formatEgp` helper for customer-facing amounts.
