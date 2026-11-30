import { collection, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase/firebase';

export const recordRef = (name, id) => doc(db, name, id);
export function recordsFrom(snapshot) {
  return snapshot.docs.map((record) => ({ ...record.data(), id: record.id }));
}
export async function listRecords(name, ...filters) {
  return recordsFrom(await getDocs(query(collection(db, name), ...filters)));
}
export function scopeToOrganization(profile) {
  return profile.role === 'officer'
    ? [where('organizationId', '==', profile.organizationId || '__unassigned__')]
    : [];
}
