# Data quality methodology

The in-app report is the primary review surface. The workbook mode shows its actual findings and totals. The public fixture is fictional and exists to demonstrate the same processing and views.

| Step | Why | Source correction |
|---|---|---|
| Remove exact duplicate value rows | Keep one job entry and isolate the repeated value in the waterfall | Enforce a unique reference and review export joins |
| Quarantine conflicting distinct versions or missing keys | Keep totals away from unresolved versions | Reconcile job IDs and versions in the shipment ledger |
| Map a branch to its reporting zone | A stable branch master gives consistent zone comparisons | Confirm the dominant branch mapping with the data team |
| Normalize day-first text and infer the native inversion | The workbook pairs unambiguous day-first strings with native values. Reversing native day/month where both are valid sharply improves chronology across both native number formats | Export ISO date strings with a date schema, then verify inferred values against the ledger |
| Flag unresolved dates and sequence violations | A suspect calendar date can corrupt filters, aging and paid days | Check booking, invoice and receipt dates against the original system |
| Normalize FX on the same raw and cleaned basis | Mixed original currencies cannot be added directly | Provide billed currency and booked conversion rates |
| Exclude cancellations from active KPIs | Active shipment reviews use jobs with Booked, In transit or Delivered status | Confirm cancellation charges and reversals with Finance |
| Retain negative margin and large values | A valid commercial exception should stay visible in the financial totals | Verify billed rates, costs, decimal placement and currency |
| Flag delivered jobs without a recorded invoice | These jobs need billing follow-up | Check billing completion and populate invoice dates at source |

The expected booking cohort is September through November 2026. Invoice and payment events can run through the reporting cutoff of 23 December 2026. The inferred inversion is source-specific and uses a population-level signal across dates and formatting alongside sequence comparisons. Native dates with days above 12 cannot be reversed. The parser retains those dates when they fall within the relevant reporting window. Where the inferred date remains out of range, the booking stays unresolved. An invoice earlier than a resolved booking stays visible for audit and is excluded from aging and paid-day calculations. Invoices have independent use when a booking is unresolved. Unparseable payment cells cannot enter the unpaid queue. Blank invoice and payment cells often reflect normal shipment or collection states.

The raw comparable baseline uses both amounts for every raw row that has usable nonnegative figures and a supported currency. Each row adjustment occurs once in the reconciliation. Quality issue observations can overlap. The outlier screen uses an upper three-IQR fence by currency and amount type on non-cancelled source rows with sufficient variation. It is a review screen. Route checks validate code shape by mode and reject origin/destination equality. Full port validity requires a reference master. Salesperson identities use exact source spellings within branch because the export has no salesperson IDs.

The local profile tracks every column on every sheet. `cleaning-audit.csv` provides source row, job, values, outcome, severity, affected metrics and branch action. Share the synthetic fixture and source-free report framework by default. Keep original records and their resulting private bundle local.
