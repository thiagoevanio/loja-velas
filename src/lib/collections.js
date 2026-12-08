import { useEffect, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, deleteDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';

// Coleções temáticas (ex.: Religiosa, Aromaterapia). Ficam em collections/{id}.
// Cada vela guarda o NOME da coleção em product.collection; ao renomear, as velas são atualizadas juntas.

export const COLLECTION_SUGGESTIONS = ['Religiosa', 'Aromaterapia', 'Datas especiais', 'Presentes', 'Decorativas', 'Relaxamento'];

let current = [];
let loaded = false;
let unsub = null;
const listeners = new Set();

function subscribe(fn) {
  listeners.add(fn);
  if (!unsub && isFirebaseReady) {
    unsub = onSnapshot(
      query(collection(db, 'collections'), orderBy('order', 'asc')),
      (snap) => {
        current = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        loaded = true;
        listeners.forEach((l) => l(current));
      },
      () => {
        loaded = true;
        listeners.forEach((l) => l(current));
      },
    );
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size && unsub) {
      unsub();
      unsub = null;
    }
  };
}

/** Lista de coleções em ordem. all=false esconde as desativadas. */
export function useCollections({ all = false } = {}) {
  const [list, setList] = useState(current);
  const [ready, setReady] = useState(loaded || !isFirebaseReady);
  useEffect(() => {
    setList(current);
    return subscribe((l) => {
      setList(l);
      setReady(true);
    });
  }, []);
  return { collections: all ? list : list.filter((c) => c.active !== false), ready };
}

/**
 * Junta as coleções cadastradas com os nomes usados nas velas (para não sumir nada).
 * Retorna [{ name, description, image, count, color, cover }] na ordem do painel.
 */
export function mergeCollections(registry, products) {
  const used = new Map();
  for (const p of products) {
    if (!p.collection) continue;
    const e = used.get(p.collection) || { count: 0, first: p };
    e.count += 1;
    used.set(p.collection, e);
  }
  const out = registry
    .filter((c) => c.active !== false)
    .map((c) => {
      const u = used.get(c.name);
      return { ...c, count: u?.count || 0, color: u?.first?.color, cover: c.image?.url || u?.first?.images?.[0]?.url || '' };
    });
  const known = new Set(registry.map((c) => c.name));
  for (const [name, u] of used) {
    if (!known.has(name)) out.push({ id: `nome-${name}`, name, count: u.count, color: u.first.color, cover: u.first.images?.[0]?.url || '' });
  }
  return out;
}

export const collectionLink = (name) => `/loja?colecao=${encodeURIComponent(name)}`;

/* ---------- Ações do painel ---------- */

export async function saveCollection(id, data) {
  const clean = {
    name: String(data.name || '').trim().slice(0, 60),
    description: String(data.description || '').trim().slice(0, 300),
    image: data.image || null,
    order: Number(data.order) || 0,
    active: data.active !== false,
    updatedAt: serverTimestamp(),
  };
  if (!clean.name) throw new Error('Dê um nome para a coleção.');
  if (id) return updateDoc(doc(db, 'collections', id), clean);
  const ref = doc(collection(db, 'collections'));
  await setDoc(ref, { ...clean, createdAt: serverTimestamp() });
  return ref.id;
}

/** Renomeia a coleção e todas as velas que estão nela. */
export async function renameCollection(col, newName) {
  const name = String(newName || '').trim().slice(0, 60);
  if (!name || name === col.name) return;
  const snap = await getDocs(query(collection(db, 'products'), where('collection', '==', col.name)));
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { collection: name }));
  batch.update(doc(db, 'collections', col.id), { name, updatedAt: serverTimestamp() });
  await batch.commit();
}

/** Apaga a coleção; as velas dela ficam "sem coleção" (não são apagadas). */
export async function removeCollection(col) {
  const snap = await getDocs(query(collection(db, 'products'), where('collection', '==', col.name)));
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { collection: '' }));
  await batch.commit();
  await deleteDoc(doc(db, 'collections', col.id));
}

/** Salva a nova ordem (a lista já na ordem desejada). */
export async function saveOrder(list) {
  const batch = writeBatch(db);
  list.forEach((c, i) => batch.update(doc(db, 'collections', c.id), { order: i + 1 }));
  await batch.commit();
}
