# Verification record

Verified locally on November 30, 2026 (Asia/Manila).

| Check | Result |
| --- | --- |
| `npm.cmd test` | 14 tests passed across five test files |
| `npm.cmd run test:rules` | 15 tests passed against demo-venility; command exited 0 |
| `npm.cmd run build` | Production build passed; Firebase auth/database split into separate chunks |
| `node scripts/browser-check.mjs` | Full officer → admin → student → attendance workflow passed in Microsoft Edge |
| Browser runtime | No page errors; no horizontal page overflow at 390px |
| Visual review | Desktop and mobile screenshots captured in ignored `.screenshots/` directory |
| `git diff --check` | Passed |

The rules suite covers competing approvals, adjacent bookings, all eight future booking slots, schedule editing, atomic cancellation, role isolation, forged participant IDs, query scopes, organization linking, inactive organization approval prevention, profile email synchronization, safe deletion, and published event history. Expected permission-denied messages in the emulator output are assertions of blocked actions, not failed tests.

An independent code reviewer identified three important issues: published drafts could be deleted, inactive organizations could publish, and email changes were absent. Regression coverage and fixes were added. A further cancellation regression protects against room capacity changes after approval.

The browser check used local demo accounts and emulator data only. No live Firebase configuration was modified, no production records were created, and nothing was deployed. Live connection still requires the user's web app environment values, publishing the rules, and first-admin setup described in firebase-setup.md. Email delivery and verification links were not tested against a live account.

## Implementation decisions

- Work stayed in the current checkout without commits, pushes, or a new worktree, as authorized.
- Room schedules support eight future approved bookings, a deliberate small-project limit. Expired locks are removed during later approvals.
- Guard updates validate a single insertion/removal and preserve all other intervals. Removing expired locks may take several small transactions; it does not erase reservation history.
- Referenced rooms/organizations remain permanently marked used. They may be archived, even if past drafts are later deleted; unused records may be permanently deleted.

These decisions and their tradeoffs are documented in database.md and README.md. No independent-review findings remain deferred.
