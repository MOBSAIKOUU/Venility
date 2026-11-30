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
  return (
    <section>
      <div className="welcome-heading">
        <span className="eyebrow">A LITTLE MORE CONNECTED</span>
        <h1>
          Hello, {profile.fullName.split(' ')[0]}
          <span className="welcome-dot">.</span>
        </h1>
        <p>Here’s what’s happening in your corner of campus.</p>
      </div>
      <ErrorMessage>{records.error}</ErrorMessage>
      <div className="welcome-banner">
        <div>
          <span className="eyebrow">MAKE ROOM FOR WHAT MATTERS</span>
          <h2>
            Your campus.
            <br />
            Your next experience.
          </h2>
          <p>
            {profile.role === 'student'
              ? 'Discover an event, meet your community, and be part of something.'
              : 'Bring your community together, one well-planned event at a time.'}
          </p>
          <button onClick={() => onSelect('Events')}>
            {profile.role === 'student' ? 'Explore events' : 'Manage events'}
          </button>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="arch arch-back" />
          <div className="arch arch-front" />
          <div className="art-circle" />
        </div>
      </div>
      {records.loading ? (
        <LoadingMessage />
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Upcoming events</span>
              <strong>{upcoming.length}</strong>
              <small>Approved campus experiences</small>
            </div>
            <div className="stat-card">
              <span>
                {profile.role === 'student' ? 'My registrations' : 'Registered participants'}
              </span>
              <strong>
                {registrations.filter((record) => record.status === 'registered').length}
              </strong>
              <small>Active registrations</small>
            </div>
            <div className="stat-card">
              <span>{profile.role === 'student' ? 'Events to discover' : 'Pending requests'}</span>
              <strong>
                {profile.role === 'student'
                  ? upcoming.length
                  : reservations.filter(
                      (record) =>
                        record.status === 'pending' &&
                        events.find((event) => event.id === record.eventId)?.status === 'pending',
                    ).length}
              </strong>
              <small>
                {profile.role === 'student'
                  ? 'Find your next activity'
                  : 'Room reservations awaiting review'}
              </small>
            </div>
          </div>
          <div className="section-heading upcoming-heading">
            <div>
              <h2>Coming up on campus</h2>
              <p>A few things to look forward to.</p>
            </div>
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
                <div>
                  <h3>{event.title}</h3>
                  <p>{formatDate(event.startsAt)}</p>
                </div>
                <StatusBadge status={event.status} />
              </div>
            ))}
            {!upcoming.length && (
              <p className="empty">
                No upcoming events yet. Your next campus experience will appear here.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
