import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseReady } from '../firebase';
import { ADMIN_EMAILS, ADMIN_UIDS } from '../config';

const AuthContext = createContext(null);

export function isProfileComplete(p) {
  const a = p?.address || {};
  return Boolean(p?.name && p?.phone && a.cep && a.street && a.number && a.neighborhood && a.city && a.state);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseReady);

  useEffect(() => {
    if (!isFirebaseReady) return;
    let unsubProfile = () => {};

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      unsubProfile();
      setUser(u);
      if (!u) {
        setProfile(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const ref = doc(db, 'users', u.uid);
      unsubProfile = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            // Primeiro acesso: cria o cadastro com os dados do Google.
            setDoc(ref, {
              name: u.displayName || '',
              email: u.email,
              photoURL: u.photoURL || '',
              phone: '',
              address: {},
              createdAt: serverTimestamp(),
            });
            return;
          }
          setProfile(snap.data());
          setLoading(false);
        },
        () => setLoading(false),
      );
    });

    return () => {
      unsubAuth();
      unsubProfile();
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      isAdmin: Boolean(
        (user?.uid && ADMIN_UIDS.includes(user.uid)) ||
        (user?.email && user.emailVerified && ADMIN_EMAILS.includes(user.email.toLowerCase())),
      ),
      profileComplete: isProfileComplete(profile),
      hasPassword: Boolean(user?.providerData?.some((p) => p.providerId === 'password')),
      login: () => signInWithPopup(auth, googleProvider),
      // Login com e-mail e senha (usado pelo dono da loja).
      loginWithPassword: (email, password) => signInWithEmailAndPassword(auth, email.trim(), password),
      resetPassword: (email) => sendPasswordResetEmail(auth, email.trim()),
      // Cria (ou troca) a senha da conta logada. Na primeira vez, liga a senha à conta Google.
      setAccountPassword: async (password) => {
        const current = auth.currentUser;
        if (current.providerData.some((p) => p.providerId === 'password')) {
          await updatePassword(current, password);
        } else {
          await linkWithCredential(current, EmailAuthProvider.credential(current.email, password));
        }
        await current.reload();
        setUser(auth.currentUser);
      },
      logout: () => signOut(auth),
    }),
    [user, profile, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
