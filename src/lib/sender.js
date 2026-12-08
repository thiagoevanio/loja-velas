import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';
import { STORE } from '../config';

// Remetente impresso na etiqueta de envio. Fica em private/store no
// Firestore, que só o admin consegue ler (o endereço de quem envia não
// deve ficar público no site). No modo demonstração fica só neste navegador.

export const EMPTY_SENDER = { name: STORE.name, address: '', city: '', cep: '' };
const KEY = 'remetente-demo';

function readLocal() {
  try {
    return { ...EMPTY_SENDER, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return EMPTY_SENDER;
  }
}

/** Remetente salvo (undefined enquanto carrega). */
export function useSender() {
  const [sender, setSender] = useState(undefined);
  useEffect(() => {
    if (!isFirebaseReady) {
      setSender(readLocal());
      return;
    }
    return onSnapshot(
      doc(db, 'private', 'store'),
      (d) => setSender({ ...EMPTY_SENDER, ...(d.data()?.sender || {}) }),
      () => setSender(EMPTY_SENDER),
    );
  }, []);
  return sender;
}

export async function saveSender(sender) {
  if (!isFirebaseReady) {
    try {
      localStorage.setItem(KEY, JSON.stringify(sender));
    } catch {
      /* armazenamento indisponível */
    }
    return;
  }
  await setDoc(doc(db, 'private', 'store'), { sender, updatedAt: serverTimestamp() }, { merge: true });
}
