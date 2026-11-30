# Project logs

Generated logs belong here and are excluded from Git. This README is tracked so the folder's purpose remains clear.

- `rules-test-output.log`: latest `npm.cmd run test:rules` output.
- `firestore-debug.log`: Firebase Firestore emulator diagnostics, collected after the rule-test command finishes.
- `browser-output.log`: latest browser workflow result.
- Other logs retain descriptive names from earlier verification runs, without the leading dot that previously hid them in the project root.

Run `npm.cmd run logs:collect` to collect any new root-level `.log` files, including logs created by manually running Firebase CLI commands. Existing files are preserved with numbered suffixes when names collide. Dependency/cache logs stay inside their own directories.

Firebase CLI may temporarily create its debug logs in the project root while running. The rule-test runner moves them here afterward. Logs can contain local environment information, so they remain untracked.
