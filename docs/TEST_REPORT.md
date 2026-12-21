# Test report

Validated on Windows using Python 3.10.11, Node 24.16.0, Vite 8.4.5 and Chrome.

| Command or check | Result |
|---|---|
| `python -B -m pytest -p no:cacheprovider` | 5 passed. Covers duplicates, quarantine, reconciliation, original row numbers, date rules, FX, eligibility and loss preservation. |
| `python -B -m scripts.clean_data` | Generated the private audit, cell profile, cleaned shipments and sequential reconciliation. |
| `python -B -m scripts.validate_data` | Cross-checked source row counts and raw and final figures directly from the Excel values. Computed six independent dashboard scenarios. |
| `npm test` | 8 passed. Covers KPI formulas, shared filters and exception boundaries, plus CRM validation and storage. |
| `npm run lint` and `npm run typecheck` | Passed. |
| `npm run build` and `npm run build:private` | Passed. Both builds reported a large chart-and-data entry chunk. Public JS was about 216 kB compressed. |
| `SAR_BROWSER=chrome` with `npm run test:e2e` | 3 passed. Checked navigation, all filter controls, charts, sorting, audit details, CRM create/edit/stage/reload, corrupt storage recovery, and 375 px mobile layout. |
| `SAR_VERIFY_PRIVATE=1` with the Chrome browser suite | 6 passed. All five workbook KPIs matched independent results for all data, one zone, one branch, one salesperson, one month and combined filters. |
| Production smoke test | Public HTTPS returned the exact deployed build bytes for HTML, JS, CSS and the favicon. Chrome exercised filtered charts, the reconciliation page, CRM persistence and the SPA fallback using those live responses. |

Desktop and mobile screenshots were captured and reviewed. Private verification files include the six full expected result sets and three manually checked source rows with their original and converted amounts.

## Fixes during verification

- Renamed the CRM component after TypeScript detected a Windows case collision.
- Scoped Vitest to unit tests, leaving Playwright to discover browser specs.
- Made filter and CRM names explicit after exact accessible-name lookups stalled.
- Added the favicon after the browser surfaced a missing-resource console error.
- The first Vercel upload tried to build an already built static folder. The corrected staging manifest let Vercel publish the verified public files.
