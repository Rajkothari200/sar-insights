# AI log

Tool used throughout this implementation: OpenAI Codex (GPT-6), including its PowerShell, Python, Git and Playwright integrations. The four excerpts below are from Raj’s supplied master prompt. The observed errors were detected by execution or automated checks during the session. Candidate validation is separate.

| Prompt excerpt | Approach and result |
|---|---|
| “Inspect the actual Excel workbook, including every worksheet, all columns, native cell types, number formats, dates, missing values and all records.” | Used openpyxl to inspect value types and formats, then compared date hypotheses across the workbook. The profile tool now records every column’s type and format counts. |
| “Do not automatically swap day and month solely to make records fit the expected reporting period.” | Compared as-stored chronology against candidate transformations and treated out-of-range values as unresolved. Preserved workbook cell values in the audit. |
| “Never average individual shipment GP percentages.” | Implemented aggregate revenue and GP using paired amounts. Created an independent Python source calculation, then compared it against the actual dashboard with Chrome. |
| “Use a versioned storage key and safe JSON parsing.” | Implemented local browser storage and validated decoded records. Tested stages, editing, reload and malformed JSON. |

## Mistakes caught

1. The first profiling probe attempted to swap every native date. Python raised `ValueError: month must be in 1..12` when a booking day exceeded 12. The probe and final parser guard that case. The regression test checks that native 17 September is preserved, and an unresolved candidate is rejected.
2. The initial React component was named `CRM.tsx` beside `crm.ts`. TypeScript on Windows reported TS1149 and resolved the import incorrectly. The page moved to `EnquiryPage.tsx`, and type checking passed.
3. The initial Vitest command discovered Playwright’s `.spec.ts` files and failed when they registered tests in the wrong runner. Scoping Vitest to `src` and running Playwright through its own command corrected the test configuration.
4. Chrome exposed that implicit labels made some exact accessible-name locators include option or error text. Explicit dashboard filter names and CRM input names resolved the control lookup, including the required-field recovery flow.
