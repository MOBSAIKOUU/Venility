import { where } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords, scopeToOrganization } from '../../shared/firestore';
import { saveEventRecord, changeEventStatus } from './eventTransactions';

export const listEvents = (profile) =>
  listRecords(
    'events',
    ...(profile.role === 'student'
      ? [where('status', '==', 'approved')]
      : scopeToOrganization(profile)),
  );
export const saveEvent = (id, values, profile) => saveEventRecord(db, id, values, profile);
export const setEventStatus = (id, status, profile, note = '') =>
  changeEventStatus(db, id, status, profile.id, note);
