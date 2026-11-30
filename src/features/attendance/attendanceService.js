import { doc, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords, scopeToOrganization } from '../../shared/firestore';

export const listAttendance = (profile) =>
  listRecords(
    'attendance',
    ...(profile.role === 'student'
      ? [where('studentId', '==', profile.id)]
      : scopeToOrganization(profile)),
  );
export const recordAttendance = (registration, status, profile) =>
  setDoc(doc(db, 'attendance', registration.id), {
    eventId: registration.eventId,
    organizationId: registration.organizationId,
    studentId: registration.studentId,
    status,
    recordedBy: profile.id,
    recordedAt: serverTimestamp(),
  });
