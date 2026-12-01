# Migration verification

Validated locally on 1 December 2026 (Asia/Karachi).

- Production React build: `npm run build`.
- Automated checks: `npm test`, using an isolated real MongoDB replica set; no application data is reset by the suite.
- Browser workflow: registration → room selection → single-unit confirmation → booking history → demo card payment → cancellation → zero active totals.
- Browser account workflow: review submission, profile editing, updated session name, logout.
- Browser admin workflow: separate staff login, ledger loading, management section and add-hotel form.
- Responsive check: phone width 390px, menu toggle, profile form and overview; no document-width overflow.
- Visual comparison: original Blazor navigation text sizes and link bounding boxes match React. Rooms filter panel, booking panel and first room-card bounding boxes match at the same default desktop viewport. Original CSS, Bootstrap and remote image URLs are retained.
- Existing source database: private users, bookings and payments were imported into the local ignored MongoDB data directory; the Git repository contains only the public catalogue and synthetic test fixtures.

The reference Blazor app was run from a temporary copy for comparison. The original Downloads project was not edited. Temporary browser-test accounts and their records were removed from the local app database after verification.

## Repeated startup and Windows MongoDB logs

The development runner was checked with an existing healthy instance: a second `npm run dev` exits successfully with the existing URL, retains the same database-owner process, and starts no additional server. Starting the API directly a second time fails before opening MongoDB. Clean shutdown followed by restart succeeds and preserves the imported catalogue and booking totals.

The suite now has 18 passing tests, including concurrent startup locks, stale-lock recovery, coalesced MongoDB failure/shutdown JSON records, partial UTF-8 log chunks, stderr errors, and final log-line delivery. The production build also passes. MongoDB stream handlers receive complete lines through the local compatibility adapter; genuine database errors remain visible.
