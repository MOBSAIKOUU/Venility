import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  BookingConflictError,
  bookingConflicts,
  updateSchedule,
} from '../reservations/bookingPolicy';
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

function previousRejections(booking, event) {
  if (booking.status !== 'rejected' || booking.rejections?.length) return booking.rejections || [];
  const review = event.status === 'rejected' ? event : booking;
  return [{ reason: review.reviewNote, reviewedBy: review.reviewedBy }];
}

async function eventHistoryDetails(database, transaction, event, completedAt) {
  const room = requireRecord(await transaction.get(doc(database, 'rooms', event.roomId)), 'Room');
  const organization = requireRecord(
    await transaction.get(doc(database, 'organizations', event.organizationId)),
    'Organization',
  );
  return {
    title: event.title,
    description: event.description,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    venue: room.name,
    organizer: organization.name,
    completedAt,
  };
}

export function publishExistingEventHistory(database, eventId) {
  return runTransaction(database, async (transaction) => {
    const historyRef = doc(database, 'eventHistory', eventId);
    if ((await transaction.get(historyRef)).exists()) return;
    const event = requireRecord(await transaction.get(doc(database, 'events', eventId)), 'Event');
    if (event.status !== 'completed' || !event.everPublished) return;
    const details = await eventHistoryDetails(database, transaction, event, event.updatedAt);
    transaction.set(historyRef, details);
  });
}

// Both review entry points confirm the room and publish the event together.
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
    if (!['pending', 'approved'].includes(reservation.status) || event.status !== 'pending')
      throw new Error('Only pending proposals can be approved.');
    const room = await requireReviewableEvent(database, transaction, event);
    const scheduleRef = doc(database, 'roomSchedules', reservation.roomId);
    const schedule = await transaction.get(scheduleRef);
    const existing = schedule.data()?.entries || [];
    const proposed = {
      eventId,
      startsAt: reservation.startsAt,
      endsAt: reservation.endsAt,
    };
    if (!existing.some((entry) => entry.eventId === eventId)) {
      let entries;
      try {
        entries = updateSchedule(existing, proposed, room.name);
      } catch (reason) {
        if (!(reason instanceof BookingConflictError)) throw reason;
        const conflicts = await Promise.all(
          reason.conflicts.map(async (entry) => {
            const record = await transaction.get(doc(database, 'events', entry.eventId));
            return { ...entry, title: record.data()?.title };
          }),
        );
        throw new BookingConflictError(room.name, conflicts);
      }
      transaction.set(scheduleRef, scheduleMutation(entries, 'add', eventId));
    }
    transaction.update(reservationRef, {
      status: 'approved',
      reviewedBy: adminId,
      reviewNote: note.trim(),
    });
    transaction.update(eventRef, {
      status: 'approved',
      reviewedBy: adminId,
      reviewNote: '',
      everPublished: true,
      updatedAt: serverTimestamp(),
    });
  });
}

async function requireReviewableEvent(database, transaction, event) {
  validateEvent(event);
  if (asDate(event.startsAt) <= new Date()) throw new Error('The event must start in the future.');
  const room = requireRecord(await transaction.get(doc(database, 'rooms', event.roomId)), 'Room');
  if (room.status !== 'available' || room.capacity < event.expectedParticipants)
    throw new Error('The room is operationally unavailable or its capacity is too small.');
  const organization = requireRecord(
    await transaction.get(doc(database, 'organizations', event.organizationId)),
    'Organization',
  );
  if (organization.status !== 'active')
    throw new Error('Reactivate the organization before submitting or approving its events.');
  return room;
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
  if (
    profile.role !== 'admin' &&
    (profile.role !== 'officer' || profile.organizationId !== values.organizationId)
  )
    throw new Error('You can manage events only for your assigned organization.');
  const reference = id ? doc(database, 'events', id) : doc(collection(database, 'events'));
  await runTransaction(database, async (transaction) => {
    const existing = id ? requireEvent(await transaction.get(reference), expectedUpdatedAt) : null;
    if (existing && existing.organizationId !== values.organizationId)
      throw new Error('An existing event cannot be moved to another organization.');
    if (existing && ['cancelled', 'completed'].includes(existing.status))
      throw new Error('Cancelled and completed events cannot be edited.');
    const room = requireRecord(
      await transaction.get(doc(database, 'rooms', values.roomId)),
      'Room',
    );
    const organization = requireRecord(
      await transaction.get(doc(database, 'organizations', values.organizationId)),
      'Organization',
    );
    if (room.status !== 'available' || Number(values.expectedParticipants) > room.capacity)
      throw new Error('Choose an available room with enough capacity.');
    if (organization.status !== 'active') throw new Error('Choose an active organization.');
    if (asDate(values.startsAt) <= new Date()) throw new Error('Choose a future event date.');
    const reservationRef = doc(database, 'reservations', reference.id);
    const previousReservation = id ? await transaction.get(reservationRef) : null;
    const oldBooking = previousReservation?.data();
    const rejections = oldBooking ? previousRejections(oldBooking, existing) : [];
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
      ...(rejections.length ? { rejections } : {}),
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
  if (status === 'approved')
    return approveBooking(database, eventId, actorId, note, expectedUpdatedAt);
  return runTransaction(database, async (transaction) => {
    const eventRef = doc(database, 'events', eventId);
    const event = requireEvent(await transaction.get(eventRef), expectedUpdatedAt);
    const reservationRef = doc(database, 'reservations', eventId);
    const reservation = requireRecord(await transaction.get(reservationRef), 'Reservation');
    let warning;
    if (status === 'pending') {
      if (event.status !== 'draft' || reservation.status !== 'pending')
        throw new Error('Save your revisions as a draft before resubmitting.');
      const room = await requireReviewableEvent(database, transaction, event);
      const schedule = await transaction.get(doc(database, 'roomSchedules', event.roomId));
      const conflicts = bookingConflicts(schedule.data()?.entries || [], { ...event, eventId });
      if (conflicts.length) warning = { room: room.name, conflicts };
    }
    if (status === 'rejected' && (event.status !== 'pending' || !note.trim())) {
      throw new Error('Only pending events can be rejected. Enter a rejection reason.');
    }
    const updatedAt = serverTimestamp();
    if (status === 'completed') {
      if (event.status !== 'approved' || asDate(event.endsAt) > new Date())
        throw new Error('Only an approved event that has ended can be marked completed.');
      const details = await eventHistoryDetails(database, transaction, event, updatedAt);
      transaction.set(doc(database, 'eventHistory', eventId), details);
    }
    if (status === 'cancelled' || status === 'rejected')
      await releaseBooking(transaction, database, reservation);
    if (status === 'cancelled')
      transaction.update(reservationRef, {
        status: 'cancelled',
      });
    if (status === 'rejected') {
      const rejection = { reason: note.trim(), reviewedBy: actorId };
      transaction.update(reservationRef, {
        status: 'rejected',
        reviewNote: rejection.reason,
        reviewedBy: actorId,
        rejections: [...previousRejections(reservation, event), rejection],
      });
    }
    transaction.update(eventRef, {
      status,
      updatedAt,
      ...(status === 'rejected' ? { reviewedBy: actorId, reviewNote: '' } : {}),
    });
    return warning;
  });
}
