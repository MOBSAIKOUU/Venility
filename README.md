# Venility

A simple campus event and facilities management system built with React, Vite, plain CSS, Firebase Authentication, and Cloud Firestore.

## Start locally

Requires Node.js 22.12+ or 24+. In a terminal in this folder:

```powershell
npm.cmd install
Copy-Item .env.example .env.local
```

Fill in `.env.local` with your Firebase web app configuration, then run:

```powershell
npm.cmd run dev
```

Open the local URL printed in the terminal. `npm.cmd` works on Windows even if PowerShell blocks `npm.ps1`. No changes to your machine's execution policy are necessary.

**The live Firebase project still needs the checked-in rules published and the first admin profile created.** Follow [Firebase setup](docs/firebase-setup.md) before signing up. Without environment values, the login page shows connection instructions instead of making Firebase requests.

## Pages and roles

| Page | Capabilities |
| --- | --- |
| Login / Registration | Email/password login and student signup |
| Student | Approved events, registration/cancellation, own attendance, profile |
| Organization officer | One organization, event drafts/submissions, rooms, reservations, participants and attendance |
| Administrator | All records, user roles/assignments, booking and event approval |

Unassigned officers can create and join one organization atomically. Only admins can change roles or reassign officers. An event uses one room. Booking approval uses transactions plus Security Rules, not just an interface conflict check.

## Readable structure

```text
src/
  app/         Application entry and routes
  auth/        Login state, auth calls, role protection
  pages/       Four main pages and shared dashboard assembly
  components/  Layout, navigation, forms and feedback
  features/    Organizations, rooms, events, reservations,
               registrations, attendance and users
  firebase/    Single Firebase initialization module
  shared/      Date handling, validation, errors and data-loading helpers
  styles/      Palette and responsive CSS
```

Components call feature services. Services contain Firebase operations. `eventTransactions.js` handles related event, reservation, and schedule writes together; it accepts a database connection so emulator tests exercise the same transaction code as the app.

## Checks

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:rules
npm.cmd run test:browser
```

Rule tests require Java 21+ and download the Firestore emulator on first use. They use only `demo-venility`, never your live project. If port 8080 is already occupied by a Firestore emulator, stop that emulator first or run `npm.cmd exec vitest run tests/rules` against the existing **demo** emulator. Do not run independent rule tests and browser checks concurrently; both load rules and test data.

`npm.cmd run test:browser` starts local Auth and Firestore emulators and Vite, then runs the officer, admin and student workflow in installed Microsoft Edge. It uses demo settings without editing `.env.local` and saves ignored screenshots in `.screenshots/`. For manual testing with running emulators, see [Firebase setup](docs/firebase-setup.md#local-emulators).

## Project documentation

Generated logs are kept in [logs/](logs/README.md). Use `npm.cmd run logs:collect` to gather any root-level logs created by manual commands. Rule tests and browser checks save their output there automatically.

- [Firebase connection and first-admin setup](docs/firebase-setup.md)
- [Database design and booking integrity](docs/database.md)
- [Demonstration and evidence checklist](docs/demo-checklist.md)
- [Approved design](docs/superpowers/specs/2026-11-30-venility-design.md)

## Deliberate limits

- Each room supports eight future approved bookings. Expired availability locks are removed during the next approval; business history remains intact.
- Unused rooms and admin-created organizations can be deleted. Used records are archived. Never-published event drafts and their reservations can be permanently deleted; published event history is preserved.
- Search matches authorized records loaded for a section. This is intended for a small classroom project, not an unbounded campus dataset.
- Attendance is manual; no QR codes, uploads, notifications, or separate backend.
- Removing Firebase Authentication accounts administratively remains a Firebase Console operation. The client does not contain privileged Admin SDK credentials.
- Email changes send a verification link; after confirmation, sign out and sign in with the new email to synchronize the profile.

Nothing in this repository automatically publishes rules, creates live data, or deploys the app.
