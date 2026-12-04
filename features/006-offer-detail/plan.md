# Plan: Offer detail

Implements `spec.md` (FR-1 to FR-3). Status: in progress (2026-12-04). As `005`'s cards route.

```
src/shared/published/dataset.ts          # copied from indudex-scrapper (PublishedOfferLookup, PublishedGoneOffer)
src/features/offer-detail/file-names.ts  # LookupFileParameter: ^(?:0|[1-9]\d{0,3})\.json$, under 4096
src/features/offer-detail/routes.ts      # offerRoutes: GET /pile/{version}/lookup/{file} over versionFile
src/features/offer-detail/routes.test.ts
src/shared/dataset/test-dataset.ts       # lookup/0.json and lookup/4095.json
src/app.ts                               # mounted after the directory
```

`schemas:check` runs against indudex-scrapper's `feat/022-offer-lookup` until its PR is merged, then its `main`.
