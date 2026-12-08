import { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';
import { useAuth } from '../context/AuthContext';

// Favoritos: na conta (users/{uid}.favorites) quando a pessoa está logada; senão, só neste aparelho.
const KEY = 'favoritos-v1';
const readLocal = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};
const writeLocal = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200)));
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new Event('favoritos'));
};

export function useFavorites() {
  const { user, profile } = useAuth();
  const [local, setLocal] = useState(readLocal);

  useEffect(() => {
    const sync = () => setLocal(readLocal());
    window.addEventListener('favoritos', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('favoritos', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Ao entrar na conta, junta os favoritos deste aparelho com os da conta.
  useEffect(() => {
    if (!user || !isFirebaseReady || !profile) return;
    const pending = readLocal().filter((id) => !(profile.favorites || []).includes(id));
    if (pending.length) {
      updateDoc(doc(db, 'users', user.uid), { favorites: arrayUnion(...pending) })
        .then(() => writeLocal([]))
        .catch(() => {});
    }
  }, [user, profile]);

  const ids = user && profile ? profile.favorites || [] : local;
  const has = (id) => ids.includes(id);
  const toggle = async (id) => {
    if (user && isFirebaseReady) {
      await updateDoc(doc(db, 'users', user.uid), { favorites: has(id) ? arrayRemove(id) : arrayUnion(id) });
    } else {
      writeLocal(has(id) ? local.filter((x) => x !== id) : [id, ...local]);
    }
  };
  return { ids, has, toggle };
}

/* ---------- Avise-me quando chegar ---------- */

const alertId = (productId, uid) => `${productId}_${uid}`;

/** O cliente já pediu aviso desta vela? */
export function useStockAlert(productId) {
  const { user } = useAuth();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!user || !productId || !isFirebaseReady) return undefined;
    return onSnapshot(doc(db, 'stockAlerts', alertId(productId, user.uid)), (d) => setOn(d.exists()), () => setOn(false));
  }, [user, productId]);

  const toggle = async (product, variant = null) => {
    if (!user) return;
    const ref = doc(db, 'stockAlerts', alertId(product.id, user.uid));
    if (on) return deleteDoc(ref);
    return setDoc(ref, {
      productId: product.id,
      productName: String(product.name || '').slice(0, 120),
      variant: variant?.id || null,
      variantLabel: variant?.label || null,
      uid: user.uid,
      createdAt: serverTimestamp(),
    });
  };
  return { on, toggle, canUse: Boolean(user) };
}

/** Painel: quantas pessoas esperam cada vela. */
export function useAlertCounts() {
  const [counts, setCounts] = useState({});
  useEffect(() => {
    if (!isFirebaseReady) return undefined;
    return onSnapshot(
      collection(db, 'stockAlerts'),
      (s) => {
        const c = {};
        s.docs.forEach((d) => {
          const p = d.data().productId;
          c[p] = (c[p] || 0) + 1;
        });
        setCounts(c);
      },
      () => {},
    );
  }, []);
  return counts;
}
