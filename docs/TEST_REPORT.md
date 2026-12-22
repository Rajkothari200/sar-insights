# Test report

Validated on Windows using Python 3.10.11, Node 24.16.0, Vite 8.4.5 and Chrome.

| Command or check | Result |
|---|---|
| `python -B -m pytest -p no:cacheprovider` | 16 passed. Covers synthetic high-precision rounding, safe integer limits, blank dates, numeric identifiers, case variants, the public fixture, isolated native dates, mixed-date columns, ambiguous readings, currency-specific deltas, conflicting job versions and deliberately perturbed in-memory verifier inputs. |
| `python -B -m scripts.clean_data` | Generated the private audit, cell profile, cleaned shipments and sequential reconciliation. |
| `python -B -m scripts.validate_data` | Cross-checked source row counts and raw and final figures directly from the Excel values. Recomputed each retained row, all six reconciliation stages and eight filter scenarios directly from the workbook. |
| `npm test` | 11 passed. Covers KPI formulas, shared filters and exception boundaries, CRM validation, identity preservation and storage, plus the public input checks. |
| `npm run lint` and `npm run typecheck` | Passed. |
| `npm run build` and `npm run build:private` | Passed. Both builds reported a large chart-and-data entry chunk. Public JS was about 217 kB compressed. |
| `SAR_BROWSER=chrome` with `npm run test:e2e` | 8 passed. Includes failed browser writes, a conflicting edit across two Chrome tabs and recovery with malformed entries. Checked six shipment filters, table sorting, zone drill-down, chart values, exception search and category totals, empty-state recovery, audit details and CRM. Checked mobile navigation and report widths at 320, 375 and 768 pixels. |
| `SAR_VERIFY_PRIVATE=1` with the Chrome browser suite | 10 passed. The five workbook KPIs matched independently calculated expectations across eight scenarios covering the entire active cohort, each month, one zone, one branch, one salesperson and combined filters. The ninth test checks reconciliation, inferred-date labels and currency rendering. The tenth confirms private mode ignores same-origin demo enquiries. |
| Production smoke test | Public HTTPS returned the exact deployed build bytes for HTML, JS, CSS and the favicon. Chrome verified the configured security headers, fictional label, chart rendering, quality report and a fictional CRM stage after reload. Only app-origin requests were observed in that flow. |

Desktop and mobile screenshots were captured and reviewed. See [Product design review](PRODUCT_REVIEW.md). Private verification files include the eight full expected result sets and three automated source-row checks with their original and converted amounts.

## Follow-up data review

The corrected test expectations failed against the previous date parser in three places. The replacement verifier also detected the mismatch in the old private bundle before regeneration. After the fix the monthly job counts and financials reconcile to the full active cohort. The original verifier shared cleaned dates and filter membership with the dashboard. It could check the arithmetic while missing an upstream calendar error. The revised verifier separately reconstructs the supplied export's date convention. Ledger confirmation is still needed for ambiguous cells.

## Fixes during verification

- Renamed the CRM component after TypeScript detected a Windows case collision.
- Scoped Vitest to unit tests, leaving Playwright to discover browser specs.
- Made filter and CRM names explicit after exact accessible-name lookups stalled.
- Added the favicon after the browser surfaced a missing-resource console error.
- The first Vercel upload tried to build an already built static folder. The corrected staging manifest let Vercel publish the verified public files.

## Release review

All 45 automated tests passed after the fixes. The public demo generator reproduces the checked-in fixture and the release has the same fictional values as the previous version. Branch counts with equal frequencies now use a deterministic secondary sort. The public build checks the reviewed fixture digest and static file list. The local source workbook was used to compare job references, customer names and salesperson labels against Git history, working files and public build bytes without printing those identifiers.

These checks cover literal, case-insensitive source matches, repository paths, app configuration, registry URLs and the published frontend files. They cannot guarantee detection of transformed material or every possible secret. Git author metadata remains public. The review did not test an authentication backend or database. Both are proposed work in the [production readiness review](ARCHITECTURE.md#production-readiness).

## Final submission review

All 45 existing regressions passed again. The additional assessment import test passed in Chrome, bringing the total to 46. It checks rejection of incorrect files, all five workbook KPIs, finance reconciliation, source-specific findings, absence of upload requests, and return to fictional mode on reset or reload. Lint, type checking and the public production build passed. The bundle-size warning remains.

The existing data pipeline and source verifier were rerun. An independent source-side recount also matched the affected-row and observation counts for each of the 13 workbook findings. The two private reviewer attachments are produced by `python -m scripts.prepare_review`. Public Git and build checks compare against known original identifiers and workbook markers.
