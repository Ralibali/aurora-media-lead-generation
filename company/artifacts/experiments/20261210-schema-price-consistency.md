# Organization pricing consistency — 10 December 2026

Work packet: `company/work-packets/WP-20261210-schema-price-consistency.yml`.

## Evidence and change

- **VERIFIED FACT:** Public HTML at <https://auroramedia.se/> and <https://auroramedia.se/ai-synlighet> included `priceRange: "4900-89000 SEK"` in the shared organization schema.
- **VERIFIED FACT:** The visible homepage and `src/data/offers.ts` state starting prices and quote-based scope. They do not establish 89,000 SEK as a maximum price.
- **INFERENCE:** Removing this optional field prevents the structured data from suggesting an unsupported upper price. The correction removes one property in `src/lib/seoHelpers.ts`; offer prices and visible content are unchanged.
- **VERIFIED FACT:** [Google's structured-data guidance](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) calls for markup that represents visible page content.
- **UNKNOWN:** The effect on search visibility and qualified leads. This is a factual consistency correction, not a measured acquisition result.

## Local verification

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed. |
| `npm run build` | Passed when run alone; 139 public pages prerendered. Existing static SEO checks passed for 112 canonical URLs, including 35 service pages. |
| `npm run lint` | Passed with 0 errors and 38 pre-existing React Refresh warnings in other files. |
| `npm run test` | 297 of 298 tests passed in the initial resource-constrained run; one existing SupportHub test exceeded its 5-second timeout. |
| `npm run test -- src/pages/admin/SupportHub.test.tsx --maxWorkers=1` | All 7 tests passed in isolation, including the timed-out test. |
| Generated HTML inspection | Homepage and `/ai-synlighet` retain the organization, exact original offers, one correct canonical and indexable robots metadata; the unsupported range is absent. |
| `git diff --check` | Passed. |

The initial concurrent lint and build processes were killed with exit 137 during workspace memory pressure. Both succeeded after being rerun sequentially with a 3 GB Node heap. No unrelated code was changed to address this environment issue.

## Handoff

Prepared on `fix/ai-search-organization-price-range`; no push or publication performed by this worker. After publication, verify that the organization data in live HTML no longer contains the unsupported range. The observable technical acceptance criterion is schema consistency; revenue impact remains unmeasured.

## Owner-approved publication

- **VERIFIED FACT:** On 10 December 2026 the owner replied **"Publicera"** to the explicit request to push the six reviewed corrections to their respective `main` branches, publish their existing Lovable frontends and verify the public URLs.
- **VERIFIED FACT:** A fresh remote check before publication found `main` still at `bbe98d7a8f04afcae5b8ab3a590bd50d12e33df7`; the reviewed product-code correction is unchanged.
- Publication and live verification are authorized by that reply. The earlier handoff above records the completed preparation phase; it is not a claim that publication has already succeeded.
