// Runs only against demo-venility in the local Firestore emulator.
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  writeBatch,
  Timestamp,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';
import {
  approveBooking,
  changeEventStatus,
  deleteDraftRecord,
  rejectBooking,
  saveEventRecord,
} from '../../src/features/events/eventTransactions.js';

let environment;
const time = (hour) =>
  Timestamp.fromDate(new Date(`2030-01-01T${String(hour).padStart(2, '0')}:00:00Z`));
const profile = (id, role, organizationId = null) => ({
  id,
  fullName: id,
  email: `${id}@example.com`,
  role,
  organizationId,
  createdAt: Timestamp.now(),
});
const event = (id, startsAt = time(1), endsAt = time(2), organizationId = 'org') => ({
  title: id,
  description: 'Workshop',
  organizationId,
  roomId: 'room',
  startsAt,
  endsAt,
  expectedParticipants: 10,
  status: 'pending',
  everPublished: false,
  createdBy: 'officer',
  reviewedBy: null,
  reviewNote: '',
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
});
const reservation = (id, data) => ({
  eventId: id,
  organizationId: data.organizationId,
  roomId: data.roomId,
  startsAt: data.startsAt,
  endsAt: data.endsAt,
  status: 'pending',
  requestedBy: 'officer',
  reviewedBy: null,
  reviewNote: '',
  createdAt: Timestamp.now(),
});
const dbFor = (uid) =>
  environment.authenticatedContext(uid, { email: `${uid}@example.com` }).firestore();

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: 'demo-venility',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
}, 30000);
beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const seed = [
      ['users/admin', profile('admin', 'admin')],
      ['users/officer', profile('officer', 'officer', 'org')],
      ['users/outsider', profile('outsider', 'officer', 'other')],
      ['users/student', profile('student', 'student')],
      ['users/student2', profile('student2', 'student')],
      ['users/newOfficer', profile('newOfficer', 'officer')],
      [
        'organizations/org',
        {
          name: 'Computing',
          acronym: 'CSS',
          category: 'Academic',
          description: '',
          adviserName: '',
          presidentName: '',
          status: 'active',
          used: true,
          createdBy: 'admin',
          createdAt: Timestamp.now(),
        },
      ],
      [
        'rooms/room',
        {
          name: 'Lab',
          building: 'A',
          capacity: 40,
          roomType: 'Lab',
          equipment: [],
          status: 'available',
          used: true,
          createdAt: Timestamp.now(),
        },
      ],
    ];
    for (const [path, value] of seed) {
      const { id, ...stored } = value;
      await setDoc(doc(db, path), stored);
    }
    for (const [id, start, end] of [
      ['eventA', 1, 2],
      ['eventB', 1, 3],
      ['eventC', 2, 3],
    ]) {
      const data = event(id, time(start), time(end));
      await setDoc(doc(db, 'events', id), data);
      await setDoc(doc(db, 'reservations', id), reservation(id, data));
    }
  });
});
afterAll(async () => environment?.cleanup());

it('rejects self-promotion, profile reassignment, and cross-student reads', async () => {
  const db = dbFor('student');
  await assertFails(updateDoc(doc(db, 'users/student'), { role: 'admin' }));
  await assertFails(updateDoc(doc(db, 'users/student'), { organizationId: 'org' }));
  await assertFails(getDoc(doc(db, 'users/student2')));
  await assertSucceeds(updateDoc(doc(db, 'users/student'), { fullName: 'New Name' }));
});
it('allows one-time organization creation only with the matching profile update', async () => {
  const db = dbFor('newOfficer');
  const organization = {
    name: 'New Org',
    acronym: 'NEW',
    category: '',
    description: '',
    adviserName: '',
    presidentName: '',
    status: 'active',
    used: true,
    createdBy: 'newOfficer',
    createdAt: serverTimestamp(),
  };
  await assertFails(setDoc(doc(db, 'organizations/new'), organization));
  const batch = writeBatch(db);
  batch.set(doc(db, 'organizations/new'), organization);
  batch.update(doc(db, 'users/newOfficer'), { organizationId: 'new' });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(doc(db, 'users/newOfficer'), { organizationId: 'org' }));
});
it('serializes competing approvals and permits adjacent bookings', async () => {
  const db = dbFor('admin');
  const results = await Promise.allSettled([
    approveBooking(db, 'eventA', 'admin', ''),
    approveBooking(db, 'eventB', 'admin', ''),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().entries).toHaveLength(1);
});
it('permits adjacent bookings and rejects forged approvals or missing guards', async () => {
  const db = dbFor('admin');
  await assertSucceeds(approveBooking(db, 'eventA', 'admin', ''));
  await assertSucceeds(approveBooking(db, 'eventC', 'admin', ''));
  await assertFails(
    updateDoc(doc(db, 'reservations/eventB'), { status: 'approved', reviewedBy: 'admin' }),
  );
  await assertFails(
    updateDoc(doc(dbFor('officer'), 'reservations/eventB'), {
      status: 'approved',
      reviewedBy: 'officer',
    }),
  );
  await assertFails(updateDoc(doc(db, 'roomSchedules/room'), { entries: [] }));
});
it('requires reservation approval before event approval and atomically cancels the booking', async () => {
  const db = dbFor('admin');
  await expect(changeEventStatus(db, 'eventA', 'approved', 'admin')).rejects.toThrow(/room/i);
  await assertFails(
    updateDoc(doc(db, 'events/eventA'), {
      status: 'approved',
      reviewedBy: 'admin',
      everPublished: true,
      updatedAt: serverTimestamp(),
    }),
  );
  await approveBooking(db, 'eventA', 'admin', '');
  await assertSucceeds(changeEventStatus(db, 'eventA', 'approved', 'admin', ''));
  await assertSucceeds(changeEventStatus(dbFor('officer'), 'eventA', 'cancelled', 'officer', ''));
  expect((await getDoc(doc(db, 'reservations/eventA'))).data().status).toBe('cancelled');
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().entries).toHaveLength(0);
});
it('clears the previous decision on resubmission and releases a rejected booking', async () => {
  const db = dbFor('admin');
  await approveBooking(db, 'eventA', 'admin', '');
  await changeEventStatus(db, 'eventA', 'rejected', 'admin', 'Change dates');
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().eventIds).toEqual([]);
  await changeEventStatus(dbFor('officer'), 'eventA', 'pending', 'officer');
  for (const path of ['events/eventA', 'reservations/eventA']) {
    expect((await getDoc(doc(db, path))).data()).toMatchObject({
      status: 'pending',
      reviewedBy: null,
      reviewNote: '',
    });
  }
});

it('requires a submitted proposal for room review and a new draft after room rejection', async () => {
  const db = dbFor('admin');
  const officer = dbFor('officer');
  const values = event('Revised');
  await rejectBooking(db, 'eventA', 'admin', 'Choose a different room');
  await assertFails(
    updateDoc(doc(officer, 'reservations/eventA'), {
      status: 'pending',
      reviewedBy: null,
      reviewNote: '',
    }),
  );
  await expect(changeEventStatus(db, 'eventA', 'approved', 'admin')).rejects.toThrow(/rejected/i);
  await saveEventRecord(officer, 'eventA', values, { id: 'officer' });
  await expect(rejectBooking(db, 'eventA', 'admin', '')).rejects.toThrow(/pending/i);
  await assertFails(
    updateDoc(doc(db, 'reservations/eventA'), { status: 'rejected', reviewedBy: 'admin' }),
  );
  await changeEventStatus(officer, 'eventA', 'pending', 'officer');
  await approveBooking(db, 'eventA', 'admin', '');
});

it('preserves another manager’s changes when an older form is saved', async () => {
  const officer = dbFor('officer');
  const ref = doc(officer, 'events/eventA');
  const original = (await getDoc(ref)).data();
  const manager = { id: 'officer' };
  await saveEventRecord(officer, 'eventA', event('Latest'), manager, original.updatedAt);
  await expect(
    saveEventRecord(officer, 'eventA', original, manager, original.updatedAt),
  ).rejects.toThrow(/changed/i);
  expect((await getDoc(ref)).data().title).toBe('Latest');
  await expect(deleteDraftRecord(officer, 'eventA', original.updatedAt)).rejects.toThrow(
    /changed/i,
  );
  await deleteDraftRecord(officer, 'eventA', (await getDoc(ref)).data().updatedAt);
  const admin = dbFor('admin');
  expect((await getDoc(doc(admin, 'events/eventA'))).exists()).toBe(false);
  expect((await getDoc(doc(admin, 'reservations/eventA'))).exists()).toBe(false);
});

it('does not approve a resubmitted proposal using a previous review screen', async () => {
  const officer = dbFor('officer');
  const admin = dbFor('admin');
  const original = (await getDoc(doc(admin, 'events/eventA'))).data();
  await saveEventRecord(officer, 'eventA', event('Revised'), { id: 'officer' }, original.updatedAt);
  await changeEventStatus(officer, 'eventA', 'pending', 'officer');
  await expect(approveBooking(admin, 'eventA', 'admin', '', original.updatedAt)).rejects.toThrow(
    /changed/i,
  );
  await approveBooking(admin, 'eventA', 'admin');
  await expect(
    changeEventStatus(admin, 'eventA', 'approved', 'admin', '', original.updatedAt),
  ).rejects.toThrow(/changed/i);
});

it('checks room availability again when publishing a proposal', async () => {
  const db = dbFor('admin');
  await approveBooking(db, 'eventA', 'admin', '');
  await updateDoc(doc(db, 'rooms/room'), { status: 'unavailable' });
  await expect(changeEventStatus(db, 'eventA', 'approved', 'admin')).rejects.toThrow(
    /unavailable/i,
  );
  await assertFails(
    updateDoc(doc(db, 'events/eventA'), {
      status: 'approved',
      reviewedBy: 'admin',
      everPublished: true,
      updatedAt: serverTimestamp(),
    }),
  );
});
it('resets approved schedules and releases their locks on edit', async () => {
  const db = dbFor('admin');
  await approveBooking(db, 'eventA', 'admin', '');
  await changeEventStatus(db, 'eventA', 'approved', 'admin', '');
  await saveEventRecord(
    dbFor('officer'),
    'eventA',
    { ...event('Edited', time(4), time(5)), status: 'draft' },
    profile('officer', 'officer', 'org'),
  );
  expect((await getDoc(doc(db, 'events/eventA'))).data().status).toBe('draft');
  expect((await getDoc(doc(db, 'reservations/eventA'))).data().status).toBe('pending');
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().entries).toHaveLength(0);
});
it('supports the full role workflow and rejects duplicate/forged participant records', async () => {
  const adminDb = dbFor('admin');
  await approveBooking(adminDb, 'eventA', 'admin', '');
  await changeEventStatus(adminDb, 'eventA', 'approved', 'admin', '');
  const db = dbFor('student');
  const registration = {
    eventId: 'eventA',
    organizationId: 'org',
    studentId: 'student',
    studentName: 'student',
    status: 'registered',
    registeredAt: serverTimestamp(),
    cancelledAt: null,
  };
  await assertFails(setDoc(doc(db, 'registrations/forged'), registration));
  await assertSucceeds(setDoc(doc(db, 'registrations/eventA_student'), registration));
  await assertFails(setDoc(doc(db, 'registrations/eventA_student'), registration));
  await assertSucceeds(
    updateDoc(doc(db, 'registrations/eventA_student'), {
      status: 'cancelled',
      cancelledAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    updateDoc(doc(db, 'registrations/eventA_student'), {
      status: 'registered',
      registeredAt: serverTimestamp(),
      cancelledAt: null,
    }),
  );
  const attendance = {
    eventId: 'eventA',
    organizationId: 'org',
    studentId: 'student',
    status: 'present',
    recordedBy: 'officer',
    recordedAt: serverTimestamp(),
  };
  await assertFails(setDoc(doc(dbFor('outsider'), 'attendance/eventA_student'), attendance));
  await assertSucceeds(setDoc(doc(dbFor('officer'), 'attendance/eventA_student'), attendance));
  await assertSucceeds(
    getDocs(query(collection(db, 'registrations'), where('studentId', '==', 'student'))),
  );
  await assertSucceeds(
    getDocs(
      query(collection(dbFor('officer'), 'registrations'), where('organizationId', '==', 'org')),
    ),
  );
  await assertFails(getDocs(collection(db, 'registrations')));
});

it('creates a real draft with its reservation and supports role-safe event queries', async () => {
  const officerDb = dbFor('officer');
  const id = await saveEventRecord(
    officerDb,
    null,
    event('New draft', time(5), time(6)),
    profile('officer', 'officer', 'org'),
  );
  expect((await getDoc(doc(officerDb, 'reservations', id))).data().status).toBe('pending');
  await changeEventStatus(officerDb, id, 'pending', 'officer');
  await assertSucceeds(
    getDocs(query(collection(officerDb, 'events'), where('organizationId', '==', 'org'))),
  );
  await assertSucceeds(
    getDocs(query(collection(dbFor('student'), 'events'), where('status', '==', 'approved'))),
  );
  await assertFails(getDoc(doc(dbFor('outsider'), 'events', id)));
});

it('supports all eight future locks without exceeding rule evaluation limits', async () => {
  await environment.withSecurityRulesDisabled(async (context) => {
    for (let i = 0; i < 8; i++) {
      const id = `capacity${i}`;
      const data = event(id, time(i * 2), time(i * 2 + 1));
      await setDoc(doc(context.firestore(), 'events', id), data);
      await setDoc(doc(context.firestore(), 'reservations', id), reservation(id, data));
    }
  });
  for (let i = 0; i < 8; i++)
    await assertSucceeds(approveBooking(dbFor('admin'), `capacity${i}`, 'admin', ''));
  expect((await getDoc(doc(dbFor('admin'), 'roomSchedules/room'))).data().entries).toHaveLength(8);
  await assertSucceeds(
    changeEventStatus(dbFor('officer'), 'capacity3', 'cancelled', 'officer', ''),
  );
  expect((await getDoc(doc(dbFor('admin'), 'roomSchedules/room'))).data().entries).toHaveLength(7);
});

it('lets an admin assign roles but rejects student registration on a pending event', async () => {
  await assertSucceeds(
    updateDoc(doc(dbFor('admin'), 'users/student2'), { role: 'officer', organizationId: 'org' }),
  );
  await assertFails(
    setDoc(doc(dbFor('student'), 'registrations/eventA_student'), {
      eventId: 'eventA',
      organizationId: 'org',
      studentId: 'student',
      studentName: 'Student',
      status: 'registered',
      registeredAt: serverTimestamp(),
      cancelledAt: null,
    }),
  );
});

it('preserves publication history when a published event is edited back to draft', async () => {
  const db = dbFor('admin');
  await approveBooking(db, 'eventA', 'admin', '');
  await changeEventStatus(db, 'eventA', 'approved', 'admin', '');
  await saveEventRecord(
    dbFor('officer'),
    'eventA',
    event('Edited', time(4), time(5)),
    profile('officer', 'officer', 'org'),
  );
  expect((await getDoc(doc(db, 'events/eventA'))).data().everPublished).toBe(true);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'events/eventA'));
  batch.delete(doc(db, 'reservations/eventA'));
  await assertFails(batch.commit());
  await assertFails(
    updateDoc(doc(db, 'events/eventA'), { everPublished: false, updatedAt: serverTimestamp() }),
  );
});

it('blocks proposals and approvals for an inactive organization', async () => {
  const db = dbFor('admin');
  await updateDoc(doc(db, 'organizations/org'), { status: 'inactive' });
  await assertFails(approveBooking(db, 'eventA', 'admin', ''));
  await assertFails(
    updateDoc(doc(db, 'events/eventA'), {
      status: 'approved',
      reviewedBy: 'admin',
      everPublished: true,
      updatedAt: serverTimestamp(),
    }),
  );
});

it('only allows a profile email to match the authenticated email', async () => {
  await assertFails(
    updateDoc(doc(dbFor('student'), 'users/student'), { email: 'forged@example.com' }),
  );
  await environment.withSecurityRulesDisabled((context) =>
    updateDoc(doc(context.firestore(), 'users/student'), { email: 'old@example.com' }),
  );
  await assertSucceeds(
    updateDoc(doc(dbFor('student'), 'users/student'), { email: 'student@example.com' }),
  );
});

it('deletes unused rooms but preserves rooms already referenced by events', async () => {
  const db = dbFor('admin');
  const room = {
    name: 'Unused',
    building: 'B',
    capacity: 20,
    roomType: '',
    equipment: [],
    status: 'available',
    used: false,
    createdAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(db, 'rooms/unused'), room));
  await assertSucceeds(deleteDoc(doc(db, 'rooms/unused')));
  await assertFails(deleteDoc(doc(db, 'rooms/room')));
  await assertFails(updateDoc(doc(db, 'rooms/room'), { used: false }));
});

it('can cancel a booking even if room capacity was reduced after approval', async () => {
  const db = dbFor('admin');
  await approveBooking(db, 'eventA', 'admin', '');
  await changeEventStatus(db, 'eventA', 'approved', 'admin', '');
  await updateDoc(doc(db, 'rooms/room'), { capacity: 5 });
  await assertSucceeds(changeEventStatus(dbFor('officer'), 'eventA', 'cancelled', 'officer', ''));
});

it('approves a third event inserted between two existing bookings', async () => {
  const db = dbFor('admin');
  await environment.withSecurityRulesDisabled(async (context) => {
    for (const [id, start, end] of [['first', 1, 2], ['second', 5, 6], ['third', 3, 4]]) {
      const data = event(id, time(start), time(end));
      await setDoc(doc(context.firestore(), 'events', id), data);
      await setDoc(doc(context.firestore(), 'reservations', id), reservation(id, data));
    }
  });
  for (const id of ['first', 'second', 'third']) {
    await approveBooking(db, id, 'admin', '');
    await changeEventStatus(db, id, 'approved', 'admin', '');
  }
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().eventIds).toEqual(['first', 'third', 'second']);
});

it('approves a third reservation after two earlier bookings have expired', async () => {
  const db = dbFor('admin');
  await environment.withSecurityRulesDisabled(async (context) => {
    const entries = [];
    for (const [id, hoursAgo] of [['expiredFirst', 4], ['expiredSecond', 2]]) {
      const startsAt = Timestamp.fromMillis(Date.now() - hoursAgo * 3600000);
      const endsAt = Timestamp.fromMillis(startsAt.toMillis() + 3600000);
      const data = { ...event(id, startsAt, endsAt), status: 'completed', everPublished: true };
      await setDoc(doc(context.firestore(), 'events', id), data);
      await setDoc(doc(context.firestore(), 'reservations', id), { ...reservation(id, data), status: 'approved', reviewedBy: 'admin' });
      entries.push({ eventId: id, startsAt, endsAt });
    }
    await setDoc(doc(context.firestore(), 'roomSchedules/room'), {
      entries, eventIds: entries.map((entry) => entry.eventId), action: 'add', eventId: 'expiredSecond', index: 1,
    });
  });
  await approveBooking(db, 'eventA', 'admin', '');
  expect((await getDoc(doc(db, 'roomSchedules/room'))).data().eventIds).toEqual(['eventA']);
});
