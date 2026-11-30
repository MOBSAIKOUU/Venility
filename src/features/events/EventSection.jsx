import { useState } from 'react';
import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { useAuth } from '../../auth/AuthProvider';
import useRecords from '../../shared/useRecords';
import { readableError } from '../../shared/errors';
import { asDate } from '../../shared/dateTime';
import { listEvents, saveEvent, setEventStatus } from './eventService';
import { listRooms } from '../rooms/roomService';
import { listOrganizations } from '../organizations/organizationService';
import { listRegistrations, registerForEvent } from '../registrations/registrationService';
import EventForm from './EventForm';
import EventList from './EventList';
import Section from '../../components/Section';
import LoadingMessage from '../../components/LoadingMessage';
import ErrorMessage from '../../components/ErrorMessage';

export default function EventSection() {
  const { profile } = useAuth();
  const events = useRecords(() => listEvents(profile), [profile.role, profile.organizationId]);
  const rooms = useRecords(listRooms);
  const organizations = useRecords(() => listOrganizations(profile), [profile.organizationId]);
  const registrations = useRecords(
    () => (profile.role === 'student' ? listRegistrations(profile) : []),
    [profile.id],
  );
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const student = profile.role === 'student';
  async function act(action, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(success);
      events.reload();
      registrations.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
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
    act(() => setEventStatus(event.id, next, profile, note), `Event marked ${next}.`);
  }
  async function removeDraft(event) {
    if (!window.confirm(`Permanently delete draft “${event.title}”?`)) return;
    await act(async () => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'events', event.id));
      batch.delete(doc(db, 'reservations', event.id));
      await batch.commit();
    }, 'Draft deleted.');
  }
  const visible = events.data
    .filter(
      (event) =>
        `${event.title} ${event.description}`.toLowerCase().includes(search.toLowerCase()) &&
        (status === 'all' || event.status === status),
    )
    .sort((a, b) => asDate(a.startsAt) - asDate(b.startsAt));
  function actions(event) {
    if (student) {
      const registered = registrations.data.some(
        (record) => record.eventId === event.id && record.status === 'registered',
      );
      const closed = asDate(event.startsAt) <= new Date();
      return (
        <button
          disabled={
            busy || registrations.loading || Boolean(registrations.error) || registered || closed
          }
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
    return (
      <>
        {!terminal && (
          <button className="secondary" disabled={busy} onClick={() => setEditing(event)}>
            Edit
          </button>
        )}
        {['draft', 'rejected'].includes(event.status) && (
          <button disabled={busy} onClick={() => transition(event, 'pending')}>
            Submit for approval
          </button>
        )}
        {profile.role === 'admin' && event.status === 'pending' && (
          <>
            <button disabled={busy} onClick={() => transition(event, 'approved')}>
              Approve event
            </button>
            <button
              className="secondary danger"
              disabled={busy}
              onClick={() => transition(event, 'rejected')}
            >
              Reject
            </button>
          </>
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
      title={student ? 'Discover campus events' : 'Events'}
      subtitle={
        student
          ? 'Find something to be part of. All times are Philippine time.'
          : 'Turn an idea into a campus experience. One event, one room.'
      }
      action={
        !student && (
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
        {error || events.error || rooms.error || organizations.error || registrations.error}
      </ErrorMessage>
      {message && (
        <p className="message success" role="status">
          {message}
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
              }, 'Draft saved. Submit it when ready.')
            }
          />
        </div>
      )}
      <div className="toolbar">
        <label className="search">
          <span className="sr-only">Search events</span>
          <input
            type="search"
            placeholder="Search campus events…"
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
        <button className="secondary" disabled={busy} onClick={() => events.reload()}>
          Refresh
        </button>
      </div>
      {events.loading ? (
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
          <span className="empty-symbol" aria-hidden="true">
            ◇
          </span>
          <h3>A little quiet here.</h3>
          <p>
            {student
              ? 'Approved events will appear here. Check back soon.'
              : 'Create an event or adjust your filters to get started.'}
          </p>
        </div>
      )}
    </Section>
  );
}
