import { useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import useRecords from '../../shared/useRecords';
import { readableError } from '../../shared/errors';
import { asDate } from '../../shared/dateTime';
import { deleteDraft, listEvents, saveEvent, setEventStatus } from './eventService';
import { listRooms } from '../rooms/roomService';
import { listOrganizations } from '../organizations/organizationService';
import { listRegistrations, registerForEvent } from '../registrations/registrationService';
import { listReservations, reviewReservation } from '../reservations/reservationService';
import EventForm from './EventForm';
import EventList from './EventList';
import Section from '../../components/Section';
import LoadingMessage from '../../components/LoadingMessage';
import ErrorMessage from '../../components/ErrorMessage';

export default function EventSection() {
  const { profile } = useAuth();
  const student = profile.role === 'student';
  const events = useRecords(() => listEvents(profile), [profile.role, profile.organizationId]);
  const rooms = useRecords(listRooms);
  const organizations = useRecords(
    () => listOrganizations(profile),
    [profile.role, profile.organizationId],
  );
  const related = useRecords(
    () => (student ? listRegistrations(profile) : listReservations(profile)),
    [profile.id, profile.role, profile.organizationId],
  );
  const byEvent = new Map(related.data.map((record) => [record.eventId, record]));
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  function refresh() {
    events.reload();
    related.reload();
    rooms.reload();
    organizations.reload();
  }

  async function act(action, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(success);
      events.reload();
      related.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  function approveRoom(event) {
    const note = window.prompt(`Approve the room for ${event.title}? Review note (optional):`, '');
    if (note === null) return;
    act(
      () => reviewReservation(event.id, 'approved', note, profile, event.updatedAt),
      'Room approved. Review the event before publishing it.',
    );
  }
  function transition(event, next) {
    let note = '';
    if (['approved', 'rejected'].includes(next)) {
      note = window.prompt(`Review note for ${event.title} (optional):`, '');
      if (note === null) return;
    } else if (
      next === 'cancelled' &&
      !window.confirm(`Cancel ${event.title} and release its room?`)
    )
      return;
    act(
      () => setEventStatus(event.id, next, profile, note, event.updatedAt),
      `Event marked ${next}.`,
    );
  }
  async function removeDraft(event) {
    if (!window.confirm(`Permanently delete draft “${event.title}”?`)) return;
    await act(() => deleteDraft(event), 'Draft deleted.');
  }
  const visible = events.data
    .filter(
      (event) =>
        `${event.title} ${event.description}`.toLowerCase().includes(search.toLowerCase()) &&
        (status === 'all' || event.status === status),
    )
    .sort((a, b) => asDate(a.startsAt) - asDate(b.startsAt));
  function actions(event) {
    const record = byEvent.get(event.id);
    if (student) {
      const registered = record?.status === 'registered';
      const closed = asDate(event.startsAt) <= new Date();
      return (
        <button
          disabled={busy || related.loading || Boolean(related.error) || registered || closed}
          onClick={() =>
            act(
              () => registerForEvent(event.id, profile),
              'You’re registered. Find this event in My registrations.',
            )
          }
        >
          {registered ? 'Registered' : closed ? 'Registration closed' : 'Register for event'}
        </button>
      );
    }
    const terminal = ['cancelled', 'completed'].includes(event.status);
    const started = asDate(event.startsAt) <= new Date();
    const pending = event.status === 'pending';
    const canApprove =
      profile.role === 'admin' && pending && !started && !related.loading && !related.error;
    return (
      <>
        {pending && <RoomReview reservation={record} started={started} />}
        {!terminal && (
          <button className="secondary" disabled={busy} onClick={() => setEditing(event)}>
            Edit
          </button>
        )}
        {!started && ['draft', 'rejected'].includes(event.status) && (
          <button disabled={busy} onClick={() => transition(event, 'pending')}>
            Submit for approval
          </button>
        )}
        {canApprove && record?.status === 'pending' && (
          <button disabled={busy} onClick={() => approveRoom(event)}>
            Approve room
          </button>
        )}
        {canApprove && record?.status === 'approved' && (
          <button disabled={busy} onClick={() => transition(event, 'approved')}>
            Approve event
          </button>
        )}
        {profile.role === 'admin' && pending && (
          <button
            className="secondary danger"
            disabled={busy}
            onClick={() => transition(event, 'rejected')}
          >
            Reject event
          </button>
        )}
        {event.status === 'approved' && asDate(event.endsAt) <= new Date() && (
          <button disabled={busy} onClick={() => transition(event, 'completed')}>
            Mark completed
          </button>
        )}
        {!terminal && (
          <button
            className="text-button danger"
            disabled={busy}
            onClick={() => transition(event, 'cancelled')}
          >
            Cancel event
          </button>
        )}
        {event.status === 'draft' && !event.everPublished && (
          <button className="text-button danger" disabled={busy} onClick={() => removeDraft(event)}>
            Delete draft
          </button>
        )}
      </>
    );
  }
  return (
    <Section
      title={student ? 'Campus events' : 'Events'}
      subtitle={
        student
          ? 'All times are Philippine time'
          : 'One room per event · All times are Philippine time'
      }
      action={
        !student &&
        !editing && (
          <button
            disabled={
              busy || !organizations.data.some((organization) => organization.status === 'active')
            }
            onClick={() => {
              setError('');
              setEditing({});
            }}
          >
            Create event
          </button>
        )
      }
    >
      <ErrorMessage>
        {error || events.error || rooms.error || organizations.error || related.error}
      </ErrorMessage>
      {message && (
        <p className="message success" role="status">
          {message}
        </p>
      )}
      {profile.role === 'officer' && !profile.organizationId && (
        <p className="muted">
          Create an organization in Organizations or ask an admin to assign you to one.
        </p>
      )}
      {editing && (
        <div className="panel form-panel">
          <h3>{editing.id ? 'Edit event' : 'Create an event'}</h3>
          <EventForm
            key={editing.id || 'new'}
            initial={editing}
            organizations={organizations.data.filter(
              (organization) =>
                organization.status === 'active' || organization.id === editing.organizationId,
            )}
            rooms={rooms.data.filter(
              (room) => room.status === 'available' || room.id === editing.roomId,
            )}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSubmit={(values) =>
              act(async () => {
                await saveEvent(editing.id, values, profile);
                setEditing(null);
                setStatus('all');
                setSearch('');
              }, 'Draft saved. Submit it when ready.')
            }
          />
        </div>
      )}
      {!editing && (
        <>
          <div className="toolbar">
            <label className="search">
              <span className="sr-only">Search events</span>
              <input
                type="search"
                placeholder="Search events"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {!student && (
              <label className="filter">
                <span className="sr-only">Filter by event status</span>
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="all">All statuses</option>
                  {['draft', 'pending', 'approved', 'rejected', 'cancelled', 'completed'].map(
                    (value) => (
                      <option key={value}>{value}</option>
                    ),
                  )}
                </select>
              </label>
            )}
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                setError('');
                setMessage('');
                refresh();
              }}
            >
              Refresh
            </button>
          </div>
          {events.loading || related.loading ? (
            <LoadingMessage />
          ) : visible.length ? (
            <EventList
              events={visible}
              rooms={rooms.data}
              organizations={organizations.data}
              renderActions={actions}
            />
          ) : (
            <div className="empty panel">
              <h3>No events found</h3>
              <p>
                {student
                  ? 'Try another search or check back later'
                  : 'Create an event or adjust your filters'}
              </p>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

function RoomReview({ reservation, started }) {
  if (started)
    return (
      <p className="review-note">The start time has passed. Edit the schedule and resubmit.</p>
    );
  if (!reservation)
    return <p className="review-note">Room request unavailable. Refresh to check again.</p>;
  if (reservation.status === 'rejected') {
    return (
      <div className="review-note">
        <strong>Room request rejected</strong>
        {reservation.reviewNote && <div>{reservation.reviewNote}</div>}
        <div>Edit the event, save a draft and resubmit for approval.</div>
      </div>
    );
  }
  return (
    <p className="review-note">
      {reservation.status === 'approved'
        ? 'Room approved. Awaiting event approval.'
        : 'Awaiting room approval.'}
    </p>
  );
}
