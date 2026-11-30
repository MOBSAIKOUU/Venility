import { asDate } from '../../shared/dateTime';

export function intervalsOverlap(start, end, otherStart, otherEnd) {
  return Number(start) < Number(otherEnd) && Number(otherStart) < Number(end);
}

// Rules validate this same bounded, sorted schedule. Never truncate live locks.
export function updateSchedule(entries, booking, now = new Date()) {
  const remaining = entries.filter(
    (entry) => entry.eventId !== booking.eventId && asDate(entry.endsAt) > now,
  );
  const start = asDate(booking.startsAt).getTime();
  const end = asDate(booking.endsAt).getTime();
  if (
    remaining.some((entry) =>
      intervalsOverlap(
        start,
        end,
        asDate(entry.startsAt).getTime(),
        asDate(entry.endsAt).getTime(),
      ),
    )
  ) {
    throw new Error('This room is already reserved during that time. Choose another schedule.');
  }
  if (remaining.length >= 8)
    throw new Error(
      'This room already has eight future bookings. Choose another room or wait for a booking to finish.',
    );
  return [...remaining, booking].sort((a, b) => asDate(a.startsAt) - asDate(b.startsAt));
}
