import { where } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords, listManagedRecords } from '../../shared/firestore';
import { saveEventRecord, changeEventStatus, deleteDraftRecord } from './eventTransactions';

export const listEvents = (profile) =>
  profile.role === 'student'
    ? listRecords('events', where('status', '==', 'approved'))
    : listManagedRecords('events', profile);
export const saveEvent = (id, values, profile) =>
  saveEventRecord(db, id, values, profile, values.updatedAt);
export const setEventStatus = (id, status, profile, note = '', updatedAt) =>
  changeEventStatus(db, id, status, profile.id, note, updatedAt);
export const deleteDraft = (event) => deleteDraftRecord(db, event.id, event.updatedAt);
