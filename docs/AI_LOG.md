# AI log

Tool used throughout this implementation: OpenAI Codex (GPT-6), including its PowerShell, Python, Git and Playwright integrations. Each excerpt below comes from a distinct user prompt. The observed errors were detected by execution or automated checks during the session. Candidate validation is separate.

| Prompt | Actual excerpt | What it led to |
|---|---|---|
| Master implementation brief | “Inspect the actual Excel workbook, including every worksheet, all columns, native cell types, number formats, dates, missing values and all records.” | Built the typed Excel profile, cleaning pipeline, report and verified dashboard. |
| Independent data audit | “Do not assume the previous AI-generated cleaning pipeline is correct.” | Found dropped bookings and rebuilt the verifier to derive expected results from Excel. |
| Zonal-head product review | “Review the running application from the perspective of someone who has only two minutes before a weekly management meeting.” | Elevated exceptions and exact values, improved mobile filters and verified navigation in Chrome. |
| CTO pre-production review | “Review the CRM's persistence behavior and the proposed production authentication and authorization design.” | Reproduced stale writes and data loss on save failures. Added recovery guards and clarified policy requirements. |
| Final submission review | “The reviewer should be able to inspect the actual assessment results, not just fictional examples.” | Prepared a private de-identified attachment, a browser-local import and a source-specific Part B report. |

## Mistakes caught

1. The first profiling probe attempted to swap every native date. Python raised `ValueError: month must be in 1..12` when a booking day exceeded 12. The probe and final parser guard that case. The regression test checks that native 17 September is preserved, and an unresolved candidate is rejected.
2. The initial React component was named `CRM.tsx` beside `crm.ts`. TypeScript on Windows reported TS1149 and resolved the import incorrectly. The page moved to `EnquiryPage.tsx`, and type checking passed.
3. The initial Vitest command discovered Playwright’s `.spec.ts` files and failed when they registered tests in the wrong runner. Scoping Vitest to `src` and running Playwright through its own command corrected the test configuration.
4. Chrome exposed that implicit labels made some exact accessible-name locators include option or error text. Explicit dashboard filter names and CRM input names resolved the control lookup, including the required-field recovery flow.

## Independent data review

Prompt excerpt from the follow-up request — “Do not assume the previous AI-generated cleaning pipeline is correct.”

OpenAI Codex reviewed the original worksheet values, XML cell types, Excel number formats and event sequences, then compared source-derived expectations with the local workbook dashboard. These checks were automated. The inferred dates still require ledger confirmation.

5. The original date parser transposed every eligible native day before checking the date window. In the synthetic regression case, October 4 became April 10 and was discarded. The initial test suite even expected October 7 to be discarded. Against the old bundle the new verifier reported a booking mismatch beginning at Excel row 56. The corrected parser keeps the only in-period date, flags cases with two plausible readings, and requires evidence per column before applying an inversion. The tests for mixed and clean native workbooks failed before this change. The clean-workbook example originally reported 31 payment days for an interval of 32.
6. The previous verifier selected rows using the generated booking dates and zones, then read invoice eligibility and event dates from the same bundle under test. This let the month error pass browser QA. The replacement calculates expectations from Excel, groups original amounts by currency and compares each retained row and each waterfall stage. A regression test alters a booking and a GP adjustment in memory and confirms the verifier detects each error.
7. During this review, the Windows file-writing step damaged the rupee symbol and punctuation in the report component. A Git diff exposed the encoding change before commit. Rewriting the file with Unicode-safe input restored the text. The quality-page browser test now checks the rendered AED rate and rupee symbol.
8. A fresh lint run after deployment scanned a minified Vercel staging asset and reported 1,994 errors. The ESLint configuration now excludes the generated staging directory alongside the two build directories.

## Pre-production review

These findings come from automated checks and code review by Codex. The failed cases below used fictional records. They do not establish that a real customer lost data.

9. The CRM set React state before the storage write, then closed the draft even on failure. A Chrome test simulated a full store and could no longer find the edited volume field. Writes now complete before the UI accepts a change. Failed edits stay open and failed stage changes retain the saved stage.
10. Saving a stale list could reverse another tab's work. In a two-tab Chrome test, one tab set Won and the other saved an older volume edit. The first tab read New after reload. The CRM now re-reads the list, checks the edited record against its original version and listens for storage changes. Simultaneous browser writes still lack database transaction guarantees.
11. Recovery silently dropped rejected records on the next save. The partial-recovery test found an enabled stage control with a malformed sibling record. Read-only recovery now preserves the stored bytes. A separate check keeps draft input from overwriting IDs or stages.
12. Financial reconciliation rounded the aggregate, while the dashboard summed rounded shipments. Two synthetic INR revenues of 1.23456 produced 24,691 and 24,692 scaled units respectively. Both views now use the same per-row conversion and rounding. The original workbook still passes the independent per-currency check.
13. Truthiness confused empty cells with invalid numeric values. A synthetic blank made entirely of spaces missed the unbilled flag, and a job reference of numeric zero disappeared. The new checks distinguish missing dates from invalid dates and normalize numeric filter values to strings. Zero as a payment serial stays unresolved, outside the unpaid queue.
14. The virtual dataset declaration hid a mismatch between actual JSON and TypeScript. Assigning the imported demo to `Bundle` raised TS2322 for branches absent from an issue. The sparse branch map is now explicit and the real fixture is checked during type checking.
15. The initial manager access proposal named a membership table but omitted a branch reference on the enquiry. Reviewing how a policy would join the two exposed the gap. The proposed design now specifies a stable branch reference, restricted ownership fields and a policy test matrix. No production identity service was deployed.
