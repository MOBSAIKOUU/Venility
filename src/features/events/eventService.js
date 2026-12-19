import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import {
  listManagedRecords,
  listRecords,
  managedRecordsQuery,
  recordsFrom,
  watchRecords,
} from '../../shared/firestore';
import {
  saveEventRecord,
  changeEventStatus,
  deleteDraftRecord,
  publishExistingEventHistory,
} from './eventTransactions';

export const listPublicOrganizationEvents = (organizationId) =>
  listRecords(
    'events',
    where('status', '==', 'approved'),
    where('organizationId', '==', organizationId),
  );

export const listEvents = (profile) =>
  profile.role === 'student'
    ? listRecords('events', where('status', '==', 'approved'))
    : listManagedRecords('events', profile);
export const saveEvent = (id, values, profile) =>
  saveEventRecord(db, id, values, profile, values.updatedAt);
export const setEventStatus = (id, status, profile, note = '', updatedAt) =>
  changeEventStatus(db, id, status, profile.id, note, updatedAt);
export const deleteDraft = (event) => deleteDraftRecord(db, event.id, event.updatedAt);

export const publishEventHistory = (id) => publishExistingEventHistory(db, id);

export const watchManagedEvents = (profile, receive, fail) =>
  watchRecords(managedRecordsQuery('events', profile), receive, fail);

export const watchApprovedEvents = (receive, fail) =>
  onSnapshot(
    query(collection(db, 'events'), where('status', '==', 'approved')),
    (snapshot) => receive(recordsFrom(snapshot)),
    fail,
  );

export const watchEventHistory = (receive, fail) =>
  onSnapshot(collection(db, 'eventHistory'), (snapshot) => receive(recordsFrom(snapshot)), fail);
