# Demonstration and evidence checklist

Use your own configured Firebase project for final screenshots. The local automated tests use a separate demo emulator and do not create records in your live Console.

## Complete transaction

- [ ] Admin: assign an officer role to a registered account, leave organization unassigned.
- [ ] Officer: create an organization; show the automatic organizationId assignment.
- [ ] Admin: add a room with building, capacity, equipment, and available status.
- [ ] Officer: create an event with that organization and room; save the draft.
- [ ] Officer: submit for approval; show pending event and reservation.
- [ ] As an admin, approve the event from Events or Reservations and show the confirmed room slot.
- [ ] Student: log in and find the approved event; register once.
- [ ] Officer: view the student in Participants & attendance and mark present.
- [ ] Student: show the registration and recorded attendance.
- [ ] Firebase Console: show the corresponding seven collections and related IDs.

## CRUD evidence

- [ ] Create/update/search organization and room records; demonstrate archive preserving history.
- [ ] Create and permanently delete a separate unused room and admin-created organization.
- [ ] Create a separate never-published event draft, edit it, then delete it; verify both event and reservation documents are removed.
- [ ] Cancel and reactivate a student registration; show the same document ID.
- [ ] Change attendance from present to absent and back; verify the same record updates.
- [ ] Cancel a published event; show cancelled reservation and released room lock while history remains.

## Security and query evidence

- [ ] Student cannot open the admin dashboard.
- [ ] Officer sees only their organization's management records.
- [ ] New public registration cannot choose an admin/officer role.
- [ ] Event approval and room confirmation succeed or fail together.
- [ ] A second overlapping reservation is rejected; a back-to-back booking succeeds.
- [ ] Show `firestore.rules` and emulator test results for direct-write restrictions.
- [ ] Show approved-event filtering, organization-scoped queries, and student-owned records.
- [ ] Capture Firebase Authentication users, role/profile documents, collection links, and rule publication.

## Explain in the presentation

- Why React pages assemble smaller components and services own Firebase calls.
- Why Firebase Authentication stores passwords separately from user profiles.
- Why role checks exist both in React and Security Rules.
- Why one event ID identifies its reservation and why student/event IDs prevent duplicates.
- How transactions and ordered room locks prevent simultaneous double booking.
- Why the eight-future-booking limit and archive rules are acceptable limitations for this classroom project.
- Which work each group member implemented and verified.
