import { useAuth } from '../auth/AuthProvider';
import useRecords from '../shared/useRecords';
import { listEvents } from '../features/events/eventService';
import { listReservations } from '../features/reservations/reservationService';
import { listRegistrations } from '../features/registrations/registrationService';
import { formatDate, asDate } from '../shared/dateTime';
import ErrorMessage from './ErrorMessage';
import LoadingMessage from './LoadingMessage';
import StatusBadge from './StatusBadge';

export default function OverviewSection({ onSelect }) {
  const { profile } = useAuth();
  const records = useRecords(async () => {
    const [events, registrations, reservations] = await Promise.all([
      listEvents(profile),
      listRegistrations(profile),
      profile.role === 'student' ? Promise.resolve([]) : listReservations(profile),
    ]);
    return { events, registrations, reservations };
  }, [profile.id, profile.organizationId]);
  const { events = [], registrations = [], reservations = [] } = records.data;
  const upcoming = events
    .filter((event) => event.status === 'approved' && asDate(event.endsAt) > new Date())
    .sort((a, b) => asDate(a.startsAt) - asDate(b.startsAt));
  const student = profile.role === 'student';
  const registrationCount = registrations.filter((record) => record.status === 'registered').length;
  const pendingRequests = reservations.filter(
    (record) =>
      record.status === 'pending' &&
      events.find((event) => event.id === record.eventId)?.status === 'pending',
  ).length;
  return (
    <section>
      <div className="welcome-heading">
        <h1>
          Hello, {profile.fullName.split(' ')[0]}
          <span className="welcome-dot">.</span>
        </h1>
        <p>Your campus at a glance</p>
      </div>
      <ErrorMessage>{records.error}</ErrorMessage>
      <div className="welcome-banner">
        <div>
          <h2>Campus events</h2>
          <p>
            {student ? 'Browse upcoming events and register' : 'Plan events and manage bookings'}
          </p>
        </div>
        <button onClick={() => onSelect('Events')}>
          {student ? 'Browse events' : 'Manage events'}
        </button>
      </div>
      {records.loading ? (
        <LoadingMessage />
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Upcoming</span>
              <strong>{upcoming.length}</strong>
            </div>
            <div className="stat-card">
              <span>{student ? 'My registrations' : 'Registered participants'}</span>
              <strong>{registrationCount}</strong>
            </div>
            {!student && (
              <div className="stat-card">
                <span>Pending requests</span>
                <strong>{pendingRequests}</strong>
              </div>
            )}
          </div>
          <div className="section-heading upcoming-heading">
            <h2>Upcoming events</h2>
            <button className="text-button" onClick={() => onSelect('Events')}>
              View events
            </button>
          </div>
          <div className="panel upcoming-list">
            {upcoming.slice(0, 4).map((event) => (
              <div className="upcoming-row" key={event.id}>
                <div className="date-tile">
                  {new Intl.DateTimeFormat('en-PH', {
                    timeZone: 'Asia/Manila',
                    month: 'short',
                    day: 'numeric',
                  }).format(asDate(event.startsAt))}
                </div>
                <div className="upcoming-details">
                  <h3>{event.title}</h3>
                  <p>{formatDate(event.startsAt)}</p>
                </div>
                <StatusBadge status={event.status} />
              </div>
            ))}
            {!upcoming.length && <p className="empty">No upcoming events</p>}
          </div>
        </>
      )}
    </section>
  );
}
