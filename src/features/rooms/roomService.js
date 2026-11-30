import { addDoc, collection, doc, deleteDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase/firebase';
import { listRecords } from '../../shared/firestore';
import { roomValues } from '../../shared/validation';

export const listRooms = () => listRecords('rooms');
export const createRoom = (values) =>
  addDoc(collection(db, 'rooms'), {
    ...roomValues(values),
    used: false,
    createdAt: serverTimestamp(),
  });
export const saveRoom = (id, values) => updateDoc(doc(db, 'rooms', id), roomValues(values));
export const archiveRoom = (id) => updateDoc(doc(db, 'rooms', id), { status: 'unavailable' });
export const deleteRoom = (id) => deleteDoc(doc(db, 'rooms', id));
