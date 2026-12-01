import StatusBadge from '../../components/StatusBadge';
import { formatDate } from '../../shared/dateTime';

export default function EventList({ events, rooms, organizations, renderActions }) {
  const name = (records, id) =>
    records.find((record) => record.id === id)?.name || 'Unavailable record';
  return (
    <div className="event-grid">
      {events.map((event) => (
        <article key={event.id} className="event-card">
          <div className="event-card-top">
            <span className="event-organization">{name(organizations, event.organizationId)}</span>
            <StatusBadge status={event.status} />
          </div>
          <h3>{event.title}</h3>
          <p className="event-description">{event.description}</p>
          <dl className="event-meta">
            <div>
              <dt>When</dt>
              <dd>
                {formatDate(event.startsAt)}
                <small>Until {formatDate(event.endsAt)}</small>
              </dd>
            </div>
            <div>
              <dt>Where</dt>
              <dd>{name(rooms, event.roomId)}</dd>
            </div>
            <div>
              <dt>Expected</dt>
              <dd>{event.expectedParticipants} participants</dd>
            </div>
          </dl>
          {event.reviewNote && <p className="review-note">Review: {event.reviewNote}</p>}
          <div className="event-actions">{renderActions(event)}</div>
        </article>
      ))}
    </div>
  );
}
