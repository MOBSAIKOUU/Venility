import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { updateSchedule } from '../reservations/bookingPolicy';
import { asDate } from '../../shared/dateTime';
import { validateEvent } from '../../shared/validation';

function requireRecord(snapshot, label) {
  if (!snapshot.exists()) throw new Error(`${label} no longer exists. Refresh this page.`);
  return snapshot.data();
}

function requireEvent(snapshot, expectedUpdatedAt) {
  const event = requireRecord(snapshot, 'Event');
  if (expectedUpdatedAt && !event.updatedAt.isEqual(expectedUpdatedAt))
    throw new Error('This event changed. Refresh the list and review the latest version.');
  return event;
}

async function checkRoom(transaction, database, event) {
  const room = requireRecord(await transaction.get(doc(database, 'rooms', event.roomId)), 'Room');
  if (room.status !== 'available' || room.capacity < event.expectedParticipants)
    throw new Error('The room is unavailable or its capacity is too small.');
  return room;
}

export async function approveBooking(database, eventId, adminId, note = '', expectedUpdatedAt) {
  const booking = requireRecord(
    await getDoc(doc(database, 'reservations', eventId)),
    'Reservation',
  );
  await clearExpiredBookings(database, booking.roomId);
  return runTransaction(database, async (transaction) => {
    const reservationRef = doc(database, 'reservations', eventId);
    const reservation = requireRecord(await transaction.get(reservationRef), 'Reservation');
    const eventRef = doc(database, 'events', eventId);
    const event = requireEvent(await transaction.get(eventRef), expectedUpdatedAt);
    if (reservation.status !== 'pending' || event.status !== 'pending')
      throw new Error('Only pending proposals can receive room approval.');
    await checkRoom(transaction, database, event);
    if (asDate(reservation.startsAt) <= new Date())
      throw new Error('Reservations must start in the future.');
    const scheduleRef = doc(database, 'roomSchedules', reservation.roomId);
    const schedule = await transaction.get(scheduleRef);
    const entries = updateSchedule(schedule.data()?.entries || [], {
      eventId,
      startsAt: reservation.startsAt,
      endsAt: reservation.endsAt,
    });
    transaction.set(scheduleRef, scheduleMutation(entries, 'add', eventId));
    transaction.update(reservationRef, {
      status: 'approved',
      reviewedBy: adminId,
      reviewNote: note.trim(),
    });
  });
}

function scheduleMutation(entries, action, eventId, removedIndex = null) {
  return {
    entries,
    eventIds: entries.map((entry) => entry.eventId),
    action,
    eventId,
    index: removedIndex ?? entries.findIndex((entry) => entry.eventId === eventId),
  };
}

async function clearExpiredBookings(database, roomId) {
  // Remove one expired lock per transaction to keep rule evaluation bounded.
  for (let attempt = 0; attempt < 8; attempt++) {
    const removed = await runTransaction(database, async (transaction) => {
      const reference = doc(database, 'roomSchedules', roomId);
      const schedule = (await transaction.get(reference)).data();
      const index =
        schedule?.entries.findIndex((entry) => asDate(entry.endsAt) <= new Date()) ?? -1;
      if (index < 0) return false;
      const eventId = schedule.entries[index].eventId;
      transaction.set(
        reference,
        scheduleMutation(
          schedule.entries.filter((entry) => entry.eventId !== eventId),
          'remove',
          eventId,
          index,
        ),
      );
      return true;
    });
    if (!removed) return;
  }
}

async function releaseBooking(transaction, database, booking) {
  if (booking?.status !== 'approved') return;
  const ref = doc(database, 'roomSchedules', booking.roomId);
  const entries = (await transaction.get(ref)).data()?.entries || [];
  const index = entries.findIndex((entry) => entry.eventId === booking.eventId);
  if (index < 0) return;
  const remaining = entries.filter((_, i) => i !== index);
  transaction.set(ref, scheduleMutation(remaining, 'remove', booking.eventId, index));
}

export async function saveEventRecord(database, id, values, profile, expectedUpdatedAt) {
  validateEvent(values);
  const reference = id ? doc(database, 'events', id) : doc(collection(database, 'events'));
  await runTransaction(database, async (transaction) => {
    const existing = id ? requireEvent(await transaction.get(reference), expectedUpdatedAt) : null;
    if (existing && ['cancelled', 'completed'].includes(existing.status))
      throw new Error('Cancelled and completed events cannot be edited.');
    const room = await checkRoom(transaction, database, values);
    const organization = requireRecord(
      await transaction.get(doc(database, 'organizations', values.organizationId)),
      'Organization',
    );
    if (organization.status !== 'active') throw new Error('Choose an active organization.');
    if (asDate(values.startsAt) <= new Date()) throw new Error('Choose a future event date.');
    const reservationRef = doc(database, 'reservations', reference.id);
    const previousReservation = id ? await transaction.get(reservationRef) : null;
    const oldBooking = previousReservation?.data();
    // Every edit returns the proposal to draft; no stale approval survives a change.
    await releaseBooking(transaction, database, oldBooking);
    const data = {
      title: values.title.trim(),
      description: values.description.trim(),
      organizationId: values.organizationId,
      roomId: values.roomId,
      startsAt: Timestamp.fromDate(asDate(values.startsAt)),
      endsAt: Timestamp.fromDate(asDate(values.endsAt)),
      expectedParticipants: Number(values.expectedParticipants),
      status: 'draft',
      createdBy: existing?.createdBy || profile.id,
      reviewedBy: null,
      reviewNote: '',
      everPublished: existing?.everPublished || false,
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    transaction.set(reference, data);
    if (!room.used) transaction.update(doc(database, 'rooms', values.roomId), { used: true });
    if (!organization.used)
      transaction.update(doc(database, 'organizations', values.organizationId), { used: true });
    transaction.set(reservationRef, {
      eventId: reference.id,
      organizationId: data.organizationId,
      roomId: data.roomId,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      status: 'pending',
      requestedBy: existing?.createdBy || profile.id,
      reviewedBy: null,
      reviewNote: '',
      createdAt: oldBooking?.createdAt || serverTimestamp(),
    });
  });
  return reference.id;
}

export async function deleteDraftRecord(database, eventId, expectedUpdatedAt) {
  return runTransaction(database, async (transaction) => {
    const eventRef = doc(database, 'events', eventId);
    const event = requireEvent(await transaction.get(eventRef), expectedUpdatedAt);
    if (event.status !== 'draft' || event.everPublished)
      throw new Error('Only unpublished drafts can be deleted.');
    transaction.delete(eventRef);
    transaction.delete(doc(database, 'reservations', eventId));
  });
}

export async function changeEventStatus(
  database,
  eventId,
  status,
  actorId,
  note = '',
  expectedUpdatedAt,
) {
  return runTransaction(database, async (transaction) => {
    const eventRef = doc(database, 'events', eventId);
    const event = requireEvent(await transaction.get(eventRef), expectedUpdatedAt);
    const reservationRef = doc(database, 'reservations', eventId);
    const reservation = requireRecord(await transaction.get(reservationRef), 'Reservation');
    if (status === 'approved' && reservation.status !== 'approved') {
      if (reservation.status === 'rejected')
        throw new Error('The room request was rejected. Edit and resubmit the event.');
      throw new Error('Approve the room request before approving this event.');
    }
    if (status === 'pending' || status === 'approved') {
      if (asDate(event.startsAt) <= new Date()) throw new Error('Choose a future event date.');
      await checkRoom(transaction, database, event);
    }
    const review = { reviewedBy: actorId, reviewNote: note.trim() };
    const reset = { reviewedBy: null, reviewNote: '' };
    if (status === 'cancelled' || status === 'rejected') {
      await releaseBooking(transaction, database, reservation);
      transaction.update(reservationRef, {
        status,
        ...(status === 'rejected' ? review : {}),
      });
    }
    if (status === 'pending') transaction.update(reservationRef, { status, ...reset });
    transaction.update(eventRef, {
      status,
      updatedAt: serverTimestamp(),
      ...(status === 'approved' ? { everPublished: true } : {}),
      ...(status === 'pending' ? reset : {}),
      ...(status === 'approved' || status === 'rejected' ? review : {}),
    });
  });
}

export async function rejectBooking(database, eventId, adminId, note = '', expectedUpdatedAt) {
  return runTransaction(database, async (transaction) => {
    const reference = doc(database, 'reservations', eventId);
    const record = requireRecord(await transaction.get(reference), 'Reservation');
    const event = requireEvent(
      await transaction.get(doc(database, 'events', eventId)),
      expectedUpdatedAt,
    );
    if (record.status !== 'pending' || event.status !== 'pending')
      throw new Error('Only pending proposals can receive a room decision.');
    transaction.update(reference, {
      status: 'rejected',
      reviewedBy: adminId,
      reviewNote: note.trim(),
    });
  });
}
