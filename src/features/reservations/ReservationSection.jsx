import { useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import useRecords from '../../shared/useRecords';
import { listReservations, listSchedules, reviewReservation } from './reservationService';
import { listEvents } from '../events/eventService';
import { listRooms } from '../rooms/roomService';
import { formatDate } from '../../shared/dateTime';
import { readableError } from '../../shared/errors';
import Section from '../../components/Section';
import StatusBadge from '../../components/StatusBadge';
import ErrorMessage from '../../components/ErrorMessage';
import LoadingMessage from '../../components/LoadingMessage';

export default function ReservationSection() {
  const { profile } = useAuth();
  const records = useRecords(() => listReservations(profile), [profile.organizationId]);
  const events = useRecords(() => listEvents(profile), [profile.organizationId]);
  const rooms = useRecords(listRooms);
  const schedules = useRecords(listSchedules);
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function review(reservation, decision) {
    const note = window.prompt(
      `${decision === 'approved' ? 'Approve' : 'Reject'} this room request. Review note (optional):`,
      '',
    );
    if (note === null) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await reviewReservation(
        reservation.id,
        decision,
        note,
        profile,
        eventFor(reservation.eventId).updatedAt,
      );
      records.reload();
      schedules.reload();
      setMessage(`Reservation ${decision}.`);
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  const eventFor = (id) => events.data.find((event) => event.id === id);
  const roomName = (id) => rooms.data.find((room) => room.id === id)?.name || id;
  const visible = records.data.filter((record) => status === 'all' || record.status === status);
  return (
    <Section title="Room reservations" subtitle="Approve the room before approving its event">
      <ErrorMessage>
        {error || records.error || events.error || rooms.error || schedules.error}
      </ErrorMessage>
      {message && (
        <p className="message success" role="status">
          {message}
        </p>
      )}
      <div className="toolbar">
        <label className="filter">
          Status{' '}
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All requests</option>
            {['pending', 'approved', 'rejected', 'cancelled'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <button
          className="secondary"
          disabled={busy}
          onClick={() => {
            setError('');
            setMessage('');
            records.reload();
            schedules.reload();
            events.reload();
            rooms.reload();
          }}
        >
          Refresh
        </button>
      </div>
      {records.loading || events.loading ? (
        <LoadingMessage />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event / room</th>
                <th>Schedule · Philippine time</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => (
                <tr key={record.id}>
                  <td>
                    <strong>{eventFor(record.eventId)?.title || record.eventId}</strong>
                    <small>{roomName(record.roomId)}</small>
                  </td>
                  <td>
                    {formatDate(record.startsAt)}
                    <small>Until {formatDate(record.endsAt)}</small>
                  </td>
                  <td>
                    <StatusBadge status={record.status} />
                  </td>
                  <td>
                    {profile.role === 'admin' &&
                    record.status === 'pending' &&
                    eventFor(record.eventId)?.status === 'pending' ? (
                      <div className="row-actions">
                        <button disabled={busy} onClick={() => review(record, 'approved')}>
                          Approve
                        </button>
                        <button
                          className="secondary danger"
                          disabled={busy}
                          onClick={() => review(record, 'rejected')}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      record.reviewNote ||
                      (eventFor(record.eventId)?.status === 'draft'
                        ? 'Event is still a draft'
                        : '—')
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && records.data.length > 0 && (
            <p className="empty">No reservations match this status.</p>
          )}
          {!records.data.length && (
            <p className="empty">No reservations yet. Saving an event creates its room request.</p>
          )}
        </div>
      )}
      <div className="panel availability">
        <h3>Approved room schedules</h3>
        <p className="muted">
          Other times are available to request. Approval checks the latest schedule automatically.
        </p>
        {schedules.data.flatMap((schedule) =>
          schedule.entries.map((entry) => (
            <p key={entry.eventId}>
              <strong>{roomName(schedule.id)}</strong> · {formatDate(entry.startsAt)} —{' '}
              {formatDate(entry.endsAt)}
            </p>
          )),
        )}
        {!schedules.data.some((schedule) => schedule.entries.length) && (
          <p className="muted">No approved bookings.</p>
        )}
        <p className="muted">
          Each room supports up to eight future approved bookings. Past bookings are cleared from
          this availability list during the next approval.
        </p>
      </div>
    </Section>
  );
}
