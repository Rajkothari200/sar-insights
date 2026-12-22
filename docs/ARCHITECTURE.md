# Architecture

Python reads typed Excel cells, applies documented transformations, and generates a private local dataset and audit. React consumes a generated data bundle and keeps filtering, aggregation and exception logic independent of rendering. The default Vite build uses a fictional fixture. The original workbook and all source-derived output stay under ignored paths or extensions.

The web app has six views in a persistent navigation shell. Booking month and other performance filters are shared across the four dashboard views. The quality view explains the full workbook population. Local storage keeps CRM records under a versioned key. A production service would own identity, authorization and durable data.

## Production readiness

The assessment release uses the approved de-identified snapshot. The default build uses fictional data. It has no authenticated identity, server database, enforceable branch access or durable CRM recovery. Never upload the private bundle, including audit examples, to a shared frontend. Serve authorized data from a backend before admitting real users. Browser filters are presentation controls.

### CRM storage today

The demo retains its existing `sar-insights.enquiries.v1` key. Private mode now uses `sar-insights.private.enquiries.v1`. Previously shared entries remain under the old key. There is no automatic copy because their source cannot be determined. Separate keys avoid accidental mixing on localhost. Anyone sharing a browser profile can read that origin's data. Use only fictional entries as advised by [OWASP's browser storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html#local-storage).

The CRM validates saved records, protects a partially recovered list from writes and leaves unsaved edits open after write failures. On a conflict, copy any needed draft values, cancel, review the newer row and reopen the edit. Browser clearing removes local entries. Two truly simultaneous writes can race between read and write. Closing the form or leaving the page discards the unsaved draft.

### Proposed service and policy checks

1. Authenticate staff through Supabase Auth with approved staff membership. Verify the signed access token on each protected server request and use the verified subject. Check current membership in the database. Treat browser-supplied roles, owners and branch filters as untrusted. Do not cache personalized responses publicly. See [Supabase guidance on verifying identity](https://supabase.com/docs/guides/auth/server-side/creating-a-client).
2. Store owner, branch, version and a timestamp alongside each enquiry. Derive owner from the authenticated user and branch from an active assignment. Enforce allowed stages, units, modes, positive volume, required text and follow-up dates in the database. Restrict client updates to editable fields. Require the expected version on write, increment atomically and surface conflicts. Record changes with actor and time. Establish retention, access logging and restore tests before onboarding staff.
3. Use a user-scoped database client and enable row level security on enquiries, memberships and any exposed reporting tables. Deny anonymous access and delete by default. For sellers, require active branch membership and ownership on reads and updates. Apply the same constraints to new records on insert and update. Keep membership changes and privileged keys server-side. See [Supabase row policies and tests](https://supabase.com/docs/guides/database/postgres/row-level-security).
4. The previous manager proposal omitted a branch field on enquiries. Reference a stable branch ID and grant only scoped reads through a server-maintained manager membership. Changes to owner or branch require an explicitly authorized workflow. Restrict audit details separately from aggregate reports.
5. Before release, test the policies with anonymous, owner, peer, wrong-branch manager, assigned manager and revoked identities. Verify denial of reassignment, unauthorized inserts, cross-user reads and writes, stale versions and direct access to protected reporting data. No backend or policy tests are implemented in this demo.

### Public release controls

The default build uses the committed synthetic generator, a pinned SHA-256 digest of its LF-normalized output and a single allowed static filename. Regenerate with `python -m scripts.demo_data` and review all changed values, including examples, before changing the digest in `scripts/publicBuild.ts`. Python tests compare the fixture to a fresh synthetic workbook. Vite rejects private mode on Vercel. Keep the dev server on loopback and stage only the reviewed public build. Check asset bytes and the public Git refs after release. Recheck for source identifiers whenever the fixture or public files change.

The hosted assessment release uses a separately verified de-identified bundle. The assessment build verifies its exact digest before embedding data. The snapshot retains exact shipment amounts, dates and branch categories. The original workbook, identifiers and identifiable audit are kept out of its static output.
