import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  verifyBeforeUpdateEmail,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';

export async function signIn(email, password) {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  const reference = doc(db, 'users', result.user.uid);
  const profile = await getDoc(reference);
  if (profile.exists() && profile.data().email !== result.user.email)
    await updateDoc(reference, { email: result.user.email });
  return result;
}
export const signOutUser = () => signOut(auth);
export async function createStudentProfile(user, fullName) {
  const reference = doc(db, 'users', user.uid);
  const existing = await getDoc(reference);
  if (!existing.exists())
    await setDoc(reference, {
      fullName: fullName.trim(),
      email: user.email,
      role: 'student',
      organizationId: null,
      createdAt: serverTimestamp(),
    });
}
export async function registerStudent({ fullName, email, password }) {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await createStudentProfile(result.user, fullName);
  return result.user;
}
export async function changeCredentials({ email, password }) {
  if (password) await updatePassword(auth.currentUser, password);
  if (email && email.trim() !== auth.currentUser.email) {
    await verifyBeforeUpdateEmail(auth.currentUser, email.trim());
    return { verificationSent: true };
  }
  return { verificationSent: false };
}
