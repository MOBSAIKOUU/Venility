import { db } from '../../firebase/firebase';
import { listRecords, scopeToOrganization } from '../../shared/firestore';
import { approveBooking, rejectBooking } from '../events/eventTransactions';

export const listReservations = (profile) =>
  listRecords('reservations', ...scopeToOrganization(profile));
export const reviewReservation = (id, decision, note, profile) =>
  decision === 'approved'
    ? approveBooking(db, id, profile.id, note)
    : rejectBooking(db, id, profile.id, note);
export const listSchedules = () => listRecords('roomSchedules');
