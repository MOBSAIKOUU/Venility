import { db } from '../../firebase/firebase';
import { listRecords, listManagedRecords } from '../../shared/firestore';
import { approveBooking, rejectBooking } from '../events/eventTransactions';

export const listReservations = (profile) => listManagedRecords('reservations', profile);
export const reviewReservation = (id, decision, note, profile, updatedAt) =>
  decision === 'approved'
    ? approveBooking(db, id, profile.id, note, updatedAt)
    : rejectBooking(db, id, profile.id, note, updatedAt);
export const listSchedules = () => listRecords('roomSchedules');
