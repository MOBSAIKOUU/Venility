import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';
import { readableError } from '../shared/errors';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [error, setError] = useState('');
  useEffect(() => {
    if (!auth) return;
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (account) => {
      stopProfile();
      setUser(account);
      setProfile(null);
      setError('');
      if (!account) {
        setLoading(false);
        return;
      }
      setLoading(true);
      stopProfile = onSnapshot(
        doc(db, 'users', account.uid),
        (snapshot) => {
          setProfile(snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null);
          setError('');
          setLoading(false);
        },
        (reason) => {
          setError(readableError(reason));
          setLoading(false);
        },
      );
    });
    return () => {
      stopAuth();
      stopProfile();
    };
  }, []);
  return (
    <AuthContext.Provider value={{ user, profile, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
}
