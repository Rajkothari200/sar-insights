# AI log

Tool used throughout this implementation: OpenAI Codex (GPT-6), including its PowerShell, Python, Git and Playwright integrations. The first four excerpts below are from Raj’s supplied master prompt. The observed errors were detected by execution or automated checks during the session. Candidate validation is separate.

| Prompt excerpt | Approach and result |
|---|---|
| “Inspect the actual Excel workbook, including every worksheet, all columns, native cell types, number formats, dates, missing values and all records.” | Used openpyxl to inspect value types and formats, then compared date hypotheses across the workbook. The profile tool now records every column’s type and format counts. |
| “Do not automatically swap day and month solely to make records fit the expected reporting period.” | Compared as-stored chronology against candidate transformations and treated out-of-range values as unresolved. Preserved workbook cell values in the audit. |
| “Never average individual shipment GP percentages.” | Implemented aggregate revenue and GP using paired amounts. Compared Python finance totals to Chrome. The follow-up audit below identified a gap in the original date checks. |
| “Use a versioned storage key and safe JSON parsing.” | Implemented local browser storage and validated decoded records. Tested stages, editing, reload and malformed JSON. |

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
