import { useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import useRecords from '../../shared/useRecords';
import { listRegistrations, cancelRegistration } from '../registrations/registrationService';
import { listEvents } from '../events/eventService';
import { listAttendance, recordAttendance } from './attendanceService';
import { readableError } from '../../shared/errors';
import Section from '../../components/Section';
import ErrorMessage from '../../components/ErrorMessage';
import LoadingMessage from '../../components/LoadingMessage';
import StatusBadge from '../../components/StatusBadge';

export default function AttendanceSection() {
  const { profile } = useAuth();
  const registrations = useRecords(() => listRegistrations(profile), [profile.organizationId]);
  const events = useRecords(() => listEvents(profile), [profile.organizationId]);
  const attendance = useRecords(() => listAttendance(profile), [profile.organizationId]);
  const [selected, setSelected] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function act(operation, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation();
      registrations.reload();
      attendance.reload();
      setMessage(success);
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section
      title="Participants & attendance"
      subtitle="See who is joining and record attendance manually."
    >
      <ErrorMessage>
        {error || registrations.error || events.error || attendance.error}
      </ErrorMessage>
      {message && (
        <p className="message success" role="status">
          {message}
        </p>
      )}
      <div className="toolbar">
        <label className="filter">
          Event{' '}
          <select value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="all">All events</option>
            {events.data.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
        </label>
        <label className="search">
          <span className="sr-only">Search participants</span>
          <input
            placeholder="Search participant name…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button
          className="secondary"
          onClick={() => {
            registrations.reload();
            attendance.reload();
          }}
        >
          Refresh
        </button>
      </div>
      {registrations.loading ? (
        <LoadingMessage />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Event</th>
                <th>Registration</th>
                <th>Attendance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {registrations.data
                .filter(
                  (record) =>
                    (selected === 'all' || record.eventId === selected) &&
                    record.studentName.toLowerCase().includes(search.toLowerCase()),
                )
                .map((record) => (
                  <tr key={record.id}>
                    <td>
                      <strong>{record.studentName}</strong>
                    </td>
                    <td>
                      {events.data.find((event) => event.id === record.eventId)?.title ||
                        record.eventId}
                    </td>
                    <td>
                      <StatusBadge status={record.status} />
                    </td>
                    <td>
                      <StatusBadge
                        status={attendance.data.find((entry) => entry.id === record.id)?.status}
                      />
                    </td>
                    <td>
                      {record.status === 'registered' && (
                        <div className="row-actions">
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              act(
                                () => recordAttendance(record, 'present', profile),
                                'Attendance recorded as present.',
                              )
                            }
                          >
                            Present
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              act(
                                () => recordAttendance(record, 'absent', profile),
                                'Attendance recorded as absent.',
                              )
                            }
                          >
                            Absent
                          </button>
                          {profile.role === 'admin' && (
                            <button
                              className="text-button danger"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm('Cancel this registration?'))
                                  act(
                                    () => cancelRegistration(record.id),
                                    'Registration cancelled.',
                                  );
                              }}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!registrations.data.length && (
            <p className="empty">Registered participants will appear here.</p>
          )}
        </div>
      )}
    </Section>
  );
}
