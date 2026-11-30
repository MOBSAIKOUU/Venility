import { doc, getDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords } from '../../shared/firestore';
import { required } from '../../shared/validation';

export const saveProfile = (id, fullName) =>
  updateDoc(doc(db, 'users', id), { fullName: required(fullName, 'Full name') });
export const listUsers = () => listRecords('users');
export async function assignUserRole(userId, role, organizationId) {
  if (!['admin', 'officer', 'student'].includes(role)) throw new Error('Choose a valid role.');
  if (role === 'officer' && organizationId) {
    const organization = await getDoc(doc(db, 'organizations', organizationId));
    if (!organization.exists() || organization.data().status !== 'active')
      throw new Error('Choose an active organization.');
  }
  // Reject reassignment while this officer owns unfinished workflows.
  const current = await getDoc(doc(db, 'users', userId));
  if (current.data().organizationId && current.data().organizationId !== organizationId) {
    const events = await listRecords('events', where('createdBy', '==', userId));
    if (events.some((event) => !['completed', 'cancelled'].includes(event.status)))
      throw new Error(
        'Complete or cancel this officer’s events before changing their organization.',
      );
  }
  const batch = writeBatch(db);
  if (role === 'officer' && organizationId)
    batch.update(doc(db, 'organizations', organizationId), { used: true });
  batch.update(doc(db, 'users', userId), {
    role,
    organizationId: role === 'officer' ? organizationId || null : null,
  });
  await batch.commit();
}
