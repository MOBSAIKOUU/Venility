import {
  collection,
  doc,
  deleteDoc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords } from '../../shared/firestore';
import { canCreateOrganization, organizationValues } from '../../shared/validation';

export async function listOrganizations(profile) {
  if (profile.role !== 'officer') return listRecords('organizations');
  if (!profile.organizationId) return [];
  const snapshot = await getDoc(doc(db, 'organizations', profile.organizationId));
  return snapshot.exists() ? [{ ...snapshot.data(), id: snapshot.id }] : [];
}
export async function createOrganization(values, profile) {
  if (!canCreateOrganization(profile)) throw new Error('You already belong to an organization.');
  const reference = doc(collection(db, 'organizations'));
  await runTransaction(db, async (transaction) => {
    const userRef = doc(db, 'users', profile.id);
    const user = await transaction.get(userRef);
    if (!canCreateOrganization(user.data()))
      throw new Error('Your organization assignment has changed. Reload this page.');
    transaction.set(reference, {
      ...organizationValues(values),
      used: profile.role === 'officer',
      createdBy: profile.id,
      createdAt: serverTimestamp(),
    });
    if (profile.role === 'officer') transaction.update(userRef, { organizationId: reference.id });
  });
}
export const saveOrganization = (id, values) =>
  updateDoc(doc(db, 'organizations', id), organizationValues(values));

// Linked business records are archived. This avoids orphaning IDs and history.
export const archiveOrganization = (id) =>
  updateDoc(doc(db, 'organizations', id), { status: 'inactive' });
export const deleteOrganization = (id) => deleteDoc(doc(db, 'organizations', id));
