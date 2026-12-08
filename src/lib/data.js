import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';
import { DEMO_PRODUCTS, DEMO_SETTINGS } from './demo';

/** Lista de produtos em tempo real. `all=true` inclui inativos (para o admin). */
export function useProducts({ all = false } = {}) {
  const [state, setState] = useState({ products: [], loading: true });

  useEffect(() => {
    if (!isFirebaseReady) {
      setState({ products: DEMO_PRODUCTS, loading: false, demo: true });
      return;
    }
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setState({ products: all ? list : list.filter((p) => p.active !== false), loading: false });
      },
      (error) => setState({ products: [], loading: false, error }),
    );
  }, [all]);

  return state;
}

export function useProduct(id) {
  const [state, setState] = useState({ product: null, loading: true });

  useEffect(() => {
    if (!isFirebaseReady) {
      setState({ product: DEMO_PRODUCTS.find((p) => p.id === id) || null, loading: false });
      return;
    }
    return onSnapshot(
      doc(db, 'products', id),
      (d) => setState({ product: d.exists() ? { id: d.id, ...d.data() } : null, loading: false }),
      () => setState({ product: null, loading: false }),
    );
  }, [id]);

  return state;
}

// Configurações da loja: uma única conexão compartilhada por todos os componentes.
let current = DEMO_SETTINGS;
let unsub = null;
const listeners = new Set();

function subscribe(fn) {
  listeners.add(fn);
  if (!unsub && isFirebaseReady) {
    unsub = onSnapshot(doc(db, 'settings', 'site'), (d) => {
      current = d.exists() ? { ...DEMO_SETTINGS, ...d.data() } : DEMO_SETTINGS;
      listeners.forEach((l) => l(current));
    });
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size && unsub) {
      unsub();
      unsub = null;
    }
  };
}

export function useSettings() {
  const [settings, setSettings] = useState(current);
  useEffect(() => {
    setSettings(current);
    return subscribe(setSettings);
  }, []);
  return settings;
}
