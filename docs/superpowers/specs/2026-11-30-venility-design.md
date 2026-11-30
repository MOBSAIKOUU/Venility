# Venility approved design

Approved in conversation on November 30, 2026. This document records that agreement; it does not authorize publishing, deployment, or changing the live Firebase project.

## Purpose and scope

A simple Campus Event and Facilities Management System for students, organization officers, and administrators. Implement the five assignment modules: users, organizations, rooms and reservations, events, registration and attendance. Real Firebase records support the full officer-to-student demonstration workflow.

## Technologies and approaches

Use React, Vite, JavaScript, React Router, plain CSS, Firebase Authentication, and Cloud Firestore. Firebase web SDK calls live in feature service files. Components focus on display and interaction.

Chosen approach: a React client connecting directly to Firebase with Security Rules. A separate Express backend adds unnecessary setup. Putting all logic inside dashboard components undermines readability. No uploads, notifications, QR attendance, charts, or calendar UI in the initial scope.

## Pages and behavior

- Login / Registration: initial visitor view; email/password login; student-only self-registration; validation and role redirection.
- Student: approved events, search and filters, own registrations and cancellation, own attendance, profile and logout.
- Officer: assigned organization details, event proposals, room availability and requests, participants and manual attendance, profile and logout.
- Admin: all records, role and organization assignments, room and event approvals, basic summary counts, profile and logout.

Sections switch within each of the three dashboards. Shared forms and lists are reusable only where useful. Display actionable errors and explicit loading, saving, and empty states. Responsive keyboard-accessible navigation and labeled inputs are required.

## Roles

New accounts are students. Only admins assign roles and organization membership. Each officer belongs to one organization; an organization can have several officers. An unassigned officer may create one organization and atomically link their own profile to it. They cannot independently change that assignment afterward. The user explicitly approved this exception.

Create the first admin manually in Firebase Console using an Authentication account and matching users document. Never expose role selection on public registration. Passwords exist only in Firebase Authentication.

## Firestore data model

Top-level collections with document ID relationships:

| Collection | ID | Main fields |
| --- | --- | --- |
| users | Authentication UID | fullName, email, role, organizationId, createdAt |
| organizations | generated | name, acronym, category, description, adviserName, presidentName, status, createdBy, createdAt |
| rooms | generated | name, building, capacity, roomType, equipment, status, createdAt |
| events | generated | title, description, organizationId, roomId, startsAt, endsAt, expectedParticipants, status, createdBy, reviewedBy, reviewNote, createdAt, updatedAt |
| reservations | event ID | eventId, organizationId, roomId, startsAt, endsAt, status, requestedBy, reviewedBy, reviewNote, createdAt |
| registrations | event ID + student UID | eventId, studentId, status, registeredAt, cancelledAt |
| attendance | registration ID | eventId, studentId, status, recordedBy, recordedAt |

An event uses exactly one room and one reservation. Multiple events may use a room at non-overlapping times. Dates use Firestore timestamps; input and display use Asia/Manila. No attendance document means not recorded, distinct from absent.

Event statuses: draft, pending, approved, rejected, cancelled, completed. Reservation statuses: pending, approved, rejected, cancelled. Registration statuses: registered, cancelled. Attendance statuses: present, absent.

## Workflow and invariants

Officer drafts event and submits booking; admin approves booking, then event; student registers; officer records attendance; event completes. Officers cannot approve their own requests. Changing room or schedule resets approval. Cancellation atomically cancels the booking and frees the room. Reactivation of a registration reuses its existing document ID.

Approved bookings must never overlap, including concurrent approvals. Implement a room-level transaction serialization mechanism with Security Rules validating its consistency; do not rely only on querying and checking bookings in the UI. The precise supporting lock structure is an implementation choice, documented and tested before use. This may add internal documents beyond the seven business collections.

Search is simple text matching over authorized loaded records, with Firestore filters for status, organization, or ownership. Rules must support those query shapes. Validate required fields, role transitions, ownership, timestamp ordering, room capacity, references, and immutable IDs. Unused records may be deleted; linked history is archived or cancelled. Avoid orphaned records.

## Readable source structure

src/app for App and routes; src/firebase/firebase.js for initialization; src/auth for provider, protection, and auth service; src/pages for four page components; src/features/{users,organizations,rooms,events,reservations,registrations,attendance} for focused components and services; src/components for shared layout and messages; src/styles/global.css for theme; src/main.jsx for entry.

## Visual design

Palette: #EBE2CC main background; #DED6C1 cards and sections; #CFC6B1 borders and secondary controls; #B7B09E selection and accents. Use dark text with adequate contrast and distinct, text-labeled status colors. Simple lists/tables and clear forms; no additional UI framework.

## Firebase setup and limits

Existing web app: Venility Web. Email/password enabled; Firestore created with deny-all rules. No React project or Firebase connection exists in the repository. Use documented environment configuration; no Admin SDK credentials in the client. Supply local rules, indexes, emulator config, and setup instructions. Do not deploy rules or write production data without an explicit publishing/configuration action.

## Verification and delivery

Test domain invariants, role isolation and malicious writes with Firestore emulators, registration deduplication, concurrent approvals, timezone handling, and end-to-end role workflow. Run production build and accessibility-oriented UI checks. Document first-admin setup, connection configuration, rule publishing, demonstration workflow, and screenshots the students must capture against their own Firebase project. Report checks that cannot run rather than imply they passed.
