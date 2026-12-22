# SAR Insights

Logistics intelligence and enquiry tracking for the SAR Logistics engineering assessment. This is an independent candidate demo.

[Open the live demo](https://sar-insights.vercel.app/) · Opens on de-identified assessment results.

- **Part A** · Compare revenue, gross profit, GP margin, unique active jobs and paid-invoice days. Filter all four performance views by booking month, zone, branch, salesperson, mode and direction.
- **Part B** · Review workbook findings and examples, branch corrections, and a sequential before-and-after INR reconciliation.
- **Part C** · Log, edit and search enquiries, update sales stages, and review overdue and due-today follow-ups.

## Review the assessment data

The hosted site opens directly on the approved **Assessment data — de-identified** snapshot. Use **Data Quality** for workbook findings, redacted examples and the INR reconciliation. The assessment report supplied separately contains the full Part B treatment rationale and branch action plan. The original workbook and identifiable audit remain local. The default repository build stays fictional and can also load the reviewed assessment attachment locally through **Overview → Open assessment data**.

The stack is React, strict TypeScript, Vite, Recharts, Tailwind CSS and Python with openpyxl. The public build runs on Vercel. Verification uses pytest, Vitest, ESLint, TypeScript and Playwright.

## Run locally

Use Node 22.12+ and Python 3.10+. The default local build uses a deterministic fictional dataset with independently generated figures, dates and identifiers. The same analytics and quality components render the original workbook in private mode.

```powershell
npm ci
npm run dev
```

For the supplied workbook, place it at the project root under its original filename.

```powershell
python -m pip install -r requirements.txt
python -m scripts.profile_data
python -m scripts.clean_data
python -m scripts.validate_data
npm run dev -- --mode private
```

The private report shows raw and cleaned counts, before/after revenue and GP, the data profile, and branch examples. The ignored `data/processed` folder contains the reconciliation, source-row audit, profile and cleaned dataset. The app’s **Data Quality** section presents the same reconciliation in business terms. To regenerate the public fixture, run `python -m scripts.demo_data`. Follow the [release controls](docs/ARCHITECTURE.md#public-release-controls) if the generator changes.

## Build and verify

```powershell
python -m pytest
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
$env:SAR_VERIFY_PRIVATE = '1'
npm run test:e2e
Remove-Item Env:SAR_VERIFY_PRIVATE
```

To regenerate the private reviewer files for this assessment snapshot, run `python -m scripts.prepare_review` after cleaning and verification. For the additional browser import test, set `SAR_VERIFY_ASSESSMENT=1` with private mode switched off. The report and JSON are created under the ignored `private/submission/` directory.

The private browser suite uses the expectations produced by `scripts.validate_data`. On a machine with Chrome already installed, set `SAR_BROWSER=chrome` for Playwright. Use `npm run build:private` for a local-only production bundle. The public assessment release uses `npm run build:assessment` and deploys only the checked static output. A standard Vercel repository build uses `npm run build`, output `dist` and the rewrite in `vercel.json`. See [Vercel’s Vite documentation](https://vercel.com/docs/frameworks/frontend/vite).

## Reporting decisions

Active shipments include Booked, In transit and Delivered. Revenue and GP share a paired, usable revenue/cost cohort. GP margin divides the aggregate gross profit by aggregate revenue. Job count includes each eligible reference once. Average paid days uses only nonnegative calendar-day intervals with usable invoice and payment dates. A blank payment date enters the overdue queue only after a valid invoice has aged beyond 60 days as of the fixed snapshot date. Outstanding shipment revenue approximates exposure because the workbook lacks partial payments and open invoice balances.

The pipeline groups exact repeated records, quarantines conflicting job records and excludes cancelled jobs from active KPIs. Its date rules preserve literal day-first text, handle native cells using the observed cohort pattern and flag unresolved dates. It retains negative margins and financial outliers for review. Fixed illustrative multipliers are INR 1, USD 85 and AED 23.15 INR per source unit, adopted on 23 December 2026. Use actual ledger FX for finance reporting. See [Data Quality](docs/DATA_QUALITY.md) and [Decisions](docs/DECISIONS.md).

## Production CRM

The current tracker is a browser-local demo. Use fictional contacts only. Demo and private mode now have separate keys on the same origin. Earlier entries stay under the demo key. Clearing browser storage removes the entries. Read-only recovery protects malformed records. See the [pre-production review and access policy test plan](docs/ARCHITECTURE.md#production-readiness).

In production, use Supabase Auth and a PostgreSQL `enquiries` table with UUID primary key, `owner_id uuid not null references auth.users(id)`, a required branch reference, version, customer and contact fields, mode, route, positive numeric volume and unit, stage, and a `follow_up date`. Index `(owner_id, stage, follow_up)`. On the server, validate the session and assign the owner from the authenticated identity. Enable RLS, restrict access to the authenticated role, and use `owner_id = (select auth.uid())` in SELECT and UPDATE `USING` policies and INSERT and UPDATE `WITH CHECK` policies. Require active branch membership, prevent owner or branch changes by clients, and limit managers to authorized branch reads through a server-managed membership table. Keep privileged credentials server-side and test cross-user reads and writes. [Supabase RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security)

The snapshot uses illustrative FX and provisional interpretations of ambiguous Excel dates. CRM storage belongs to the browser profile and lacks a shared server or transactional writes. The build reports a bundle-size warning.

With another week, reconcile the inferred dates and reference FX against branch ledgers, add versioned recurring ingestion with source checks, and ship shared CRM storage with owner and manager policy tests.

## Documentation

[Requirements](docs/REQUIREMENTS.md) · [Architecture](docs/ARCHITECTURE.md) · [Data Quality](docs/DATA_QUALITY.md) · [Test Report](docs/TEST_REPORT.md) · [AI Log](docs/AI_LOG.md) · [Interview Guide](docs/INTERVIEW_GUIDE.md)
