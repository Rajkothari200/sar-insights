# Interview guide

## Two-minute demo

1. Start on Overview. Read the five headline KPIs and point out the snapshot date and booking-month basis.
2. Select a zone and drill to branch performance. Sort Salespeople by gross profit and review the same filter context.
3. Open Exceptions. Explain why one job can contribute to two categories, and why sixty days exactly is outside the overdue rule.
4. Open Data Quality. Expand a finding, and show how the duplicate and cancellation adjustments connect raw financial totals to dashboard totals.
5. Create a fictional enquiry, move it to Quoted, refresh and find it again. Explain that persistence belongs to this browser.

## Five-minute walkthrough

- **Minute 1** · Start with the workbook and the two data modes. The public build is fictional. Private mode reads a generated workbook bundle.
- **Minute 2** · Point to `scripts/pipeline.py`. Follow exact repeats, conflicting versions, native Excel dates and the audit row references.
- **Minute 3** · Describe the paired financial cohort and fixed FX assumptions in `scripts/config.py`. Explain why 14% aggregate margin can differ from an average of shipment percentages.
- **Minute 4** · Trace a filter through `src/analytics.ts`, then a card through `src/Dashboard.tsx`. Show how `scripts/validate_data.py` calculates expected totals independently from source amounts.
- **Minute 5** · Describe browser-local storage in `src/crm.ts` and `src/EnquiryPage.tsx`. Propose Supabase Auth and owner-checked PostgreSQL RLS for a shared CRM.

## Likely questions

- **Why Python and React?** openpyxl reads the native cell values and styles needed for the audit. TypeScript keeps business functions explicit and testable across the UI.
- **Why infer a date correction?** Independent comparison across date styles and shipment chronology showed a repeated native date conversion pattern. Unresolved records remain traceable for source correction.
- **What do the totals include?** Active jobs with valid paired amounts feed revenue and GP. A missing invoice or payment affects its own date-based metric. Cancelled jobs stay in the audit.
- **What if a job has multiple source versions?** Only exact repeats are collapsed. Distinct competing records with the same reference need a source decision before entering performance totals.
- **How would you improve the FX and aging?** Add transaction rates, open invoice balances, credit notes and partial payment data.
- **How does a manager see team records?** Server-maintained branch membership and RLS determine the manager’s permission. Test owner, peer and manager access directly at the database.

## Practice a live change

- Make aging thresholds configurable and add exact boundary tests in `src/analytics.test.ts`.
- Add a CRM volume unit in `src/crm.ts`, then run CRM tests and try it in the enquiry form.
- Add a zone context column to the salesperson view and verify sorting still works.
- Use `npm test`, `npm run test:e2e`, and `python -m pytest`. For original-data checks, run the private steps in the README.
