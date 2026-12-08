import { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db, functions, isFirebaseReady } from '../firebase';

// Avaliações: lidas direto do banco, gravadas pelo servidor (que confere a compra).

const BOUGHT = ['pago', 'em_preparo', 'enviado', 'entregue'];
const sortNewest = (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);

function useQueryList(makeQuery, deps) {
  const [state, setState] = useState({ list: [], loading: true });
  useEffect(() => {
    const q = isFirebaseReady ? makeQuery() : null;
    if (!q) {
      setState({ list: [], loading: false });
      return undefined;
    }
    return onSnapshot(
      q,
      (snap) => setState({ list: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false }),
      () => setState({ list: [], loading: false }),
    );
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

/** Avaliações visíveis de uma vela, mais recentes primeiro. */
export function useProductReviews(productId) {
  return useQueryList(
    () => (productId ? query(collection(db, 'reviews'), where('productId', '==', productId), where('hidden', '==', false), orderBy('createdAt', 'desc')) : null),
    [productId],
  );
}

/** Avaliações que o cliente já escreveu. */
export function useMyReviews(uid) {
  const r = useQueryList(() => (uid ? query(collection(db, 'reviews'), where('uid', '==', uid)) : null), [uid]);
  return { ...r, list: [...r.list].sort(sortNewest) };
}

/** Todas as avaliações (painel). */
export function useAllReviews() {
  return useQueryList(() => query(collection(db, 'reviews'), orderBy('createdAt', 'desc')), []);
}

/** Velas que o cliente comprou (pedidos pagos), sem repetir. */
export function useMyPurchases(uid) {
  const r = useQueryList(() => (uid ? query(collection(db, 'orders'), where('uid', '==', uid)) : null), [uid]);
  const map = new Map();
  for (const o of r.list) {
    if (!BOUGHT.includes(o.status)) continue;
    for (const i of o.items || []) {
      if (!map.has(i.id)) map.set(i.id, { id: i.id, name: i.name, image: i.image, orderId: o.id, at: o.createdAt });
    }
  }
  return { loading: r.loading, products: [...map.values()] };
}

export async function submitReview({ productId, rating, text }) {
  const res = await httpsCallable(functions, 'submitReview')({ productId, rating, text });
  return res.data;
}
export async function removeReview(reviewId) {
  return (await httpsCallable(functions, 'removeReview')({ reviewId })).data;
}
export async function moderateReview(reviewId, patch) {
  return (await httpsCallable(functions, 'moderateReview')({ reviewId, ...patch })).data;
}

export function reviewErrorMessage(e) {
  if (['functions/permission-denied', 'functions/invalid-argument', 'functions/not-found', 'functions/unauthenticated'].includes(e?.code)) return e.message;
  return 'Não foi possível enviar agora. Tente de novo em instantes.';
}

export const RATING_WORDS = ['', 'Não gostei', 'Poderia ser melhor', 'Boa', 'Muito boa', 'Amei!'];
