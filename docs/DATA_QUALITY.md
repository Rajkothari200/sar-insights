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

The expected booking cohort is September through November 2026. Invoice and payment events can run through the reporting cutoff of 23 December 2026. Each column must have unambiguous day-first slash text (all leading days above 12), at least two distinct out-of-period native dates whose inverses fit, and a majority of native cells showing that pattern. These thresholds are engineering choices based on this export. Excel display formats alone cannot establish the intended date.

With that evidence, a reversed date is used only when it fits the field's window. A valid stored date survives when the reversal falls outside the window. If both readings fit and differ, the cohort interpretation is provisional and the audit records both under “Two plausible native dates”. If neither fits, the date stays unresolved. The parser preserves clean native columns without the inversion pattern. The pipeline flags sequence conflicts for review even where a different interpretation could resolve them.

An invoice earlier than a resolved booking stays visible for audit and is excluded from aging and paid-day calculations. Invoices have independent use when a booking is unresolved. Unparseable payment cells cannot enter the unpaid queue. Blank invoice and payment cells often reflect normal shipment or collection states.

The raw comparable baseline uses both amounts for every raw row that has usable nonnegative figures and a supported currency. The pipeline converts revenue and cost per row, rounds each to the nearest 0.0001 INR with ties to even and sums the same integers for reconciliation and KPIs. The export stops if totals exceed JavaScript safe integer precision. Each row adjustment occurs once in the reconciliation. Quality issue observations can overlap. The outlier screen uses an upper three-IQR fence by currency and amount type on non-cancelled source rows with sufficient variation. It is a review screen. Route checks validate code shape by mode and reject origin/destination equality. Full port validity requires a reference master. Salesperson rankings use exact trimmed spellings within branch because the export has no employee IDs. The audit flags within-branch capitalization variants for confirmation. It does not merge them.

The local profile tracks every column on every sheet. `cleaning-audit.csv` provides source row, job, values, outcome, severity, affected metrics and branch action. Share the synthetic fixture and source-free report framework by default. Keep original records and their resulting private bundle local.

## Verification boundary

The independent verifier targets the supplied export. It separately encodes its observed native-day pattern, branch majority mapping, reference rates, monetary precision and cutoff. It derives expectations before reading any generated values and checks source-row identity, dates, paid intervals, normalized amounts, and every reconciliation step. For new exports it raises an error on unexpected date or financial assumptions so they can be reviewed. The public fixture has its own synthetic browser suite.
