import { useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { useAuth } from '../../auth/AuthProvider';
import useRecords from '../../shared/useRecords';
import { listRegistrations, cancelRegistration } from './registrationService';
import { listAttendance } from '../attendance/attendanceService';
import { readableError } from '../../shared/errors';
import { formatDate } from '../../shared/dateTime';
import Section from '../../components/Section';
import StatusBadge from '../../components/StatusBadge';
import ErrorMessage from '../../components/ErrorMessage';
import LoadingMessage from '../../components/LoadingMessage';

export default function RegistrationSection() {
  const { profile } = useAuth();
  const records = useRecords(async () => {
    const registrations = await listRegistrations(profile);
    return Promise.all(
      registrations.map(async (record) => {
        const event = await getDoc(doc(db, 'events', record.eventId));
        return { ...record, event: event.data() };
      }),
    );
  }, [profile.id]);
  const attendance = useRecords(() => listAttendance(profile), [profile.id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function cancel(record) {
    if (!window.confirm('Cancel your registration for this event?')) return;
    setBusy(true);
    setError('');
    try {
      await cancelRegistration(record.id);
      records.reload();
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section
      title="My registrations"
      subtitle="Your plans, your participation, your campus memories."
    >
      <ErrorMessage>{error || records.error || attendance.error}</ErrorMessage>
      {records.loading ? (
        <LoadingMessage />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Schedule</th>
                <th>Registration</th>
                <th>Attendance</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {records.data.map((record) => (
                <tr key={record.id}>
                  <td>
                    <strong>{record.event?.title || 'Event unavailable'}</strong>
                    <small>{record.event?.status}</small>
                  </td>
                  <td>{formatDate(record.event?.startsAt)}</td>
                  <td>
                    <StatusBadge status={record.status} />
                  </td>
                  <td>
                    <StatusBadge
                      status={attendance.data.find((entry) => entry.id === record.id)?.status}
                    />
                  </td>
                  <td>
                    {record.status === 'registered' &&
                      record.event?.startsAt.toDate() > new Date() && (
                        <button
                          className="text-button danger"
                          disabled={busy}
                          onClick={() => cancel(record)}
                        >
                          Cancel registration
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!records.data.length && (
            <p className="empty">
              Your registrations will appear here. Discover an event to get started.
            </p>
          )}
        </div>
      )}
    </Section>
  );
}
