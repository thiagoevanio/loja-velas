import { useEffect, useState } from 'react';
import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';
import { updateDemo, useDemoState } from './demoStore';

// Conversas entre cliente e atelier: uma por cliente, em conversations/{uid},
// com as mensagens na subcoleção "messages". No modo demonstração (sem
// Firebase) tudo roda em memória, com conversas de exemplo.

/* ---------- Mensagens de uma conversa ---------- */

function useLiveMessages(uid) {
  const [messages, setMessages] = useState(null);
  useEffect(() => {
    setMessages(null);
    if (!uid) return;
    const q = query(collection(db, 'conversations', uid, 'messages'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, (s) => setMessages(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setMessages([]));
  }, [uid]);
  return messages;
}
function useDemoMessages(uid) {
  const { messages } = useDemoState();
  return uid ? messages[uid] || [] : null;
}

/** Mensagens da conversa do cliente `uid` (null enquanto carrega). */
export const useMessages = isFirebaseReady ? useLiveMessages : useDemoMessages;

/* ---------- Lista de conversas (painel) ---------- */

function useLiveConversations() {
  const [convos, setConvos] = useState(null);
  useEffect(() => {
    const q = query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'));
    return onSnapshot(q, (s) => setConvos(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setConvos([]));
  }, []);
  return convos;
}
function useDemoConversations() {
  const { conversations } = useDemoState();
  return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Todas as conversas, da mais recente para a mais antiga. */
export const useConversations = isFirebaseReady ? useLiveConversations : useDemoConversations;

function useLiveUnreadCount() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const q = query(collection(db, 'conversations'), where('unreadByAdmin', '==', true));
    return onSnapshot(q, (s) => setCount(s.size), () => {});
  }, []);
  return count;
}
const useDemoUnreadCount = () => useDemoState().conversations.filter((c) => c.unreadByAdmin).length;

/** Quantas conversas têm mensagem que o dono ainda não leu. */
export const useUnreadCount = isFirebaseReady ? useLiveUnreadCount : useDemoUnreadCount;

/* ---------- Ações ---------- */

/** Envia mensagem. from = 'cliente' | 'loja'. `meta` = dados do cliente (só quando o cliente envia). */
export async function sendMessage(uid, from, text, meta = {}) {
  const body = text.trim();
  if (!body) return;
  const summary = {
    lastMessage: body.slice(0, 140),
    lastFrom: from,
    ...(from === 'cliente' ? { unreadByAdmin: true } : { unreadByUser: true }),
  };

  if (!isFirebaseReady) {
    const now = new Date();
    updateDemo((s) => ({
      ...s,
      messages: { ...s.messages, [uid]: [...(s.messages[uid] || []), { id: `m${now.getTime()}`, text: body, from, createdAt: now }] },
      conversations: s.conversations.map((c) => (c.id === uid ? { ...c, ...summary, updatedAt: now } : c)),
    }));
    return;
  }

  await addDoc(collection(db, 'conversations', uid, 'messages'), { text: body, from, createdAt: serverTimestamp() });
  await setDoc(doc(db, 'conversations', uid), { ...meta, ...summary, updatedAt: serverTimestamp() }, { merge: true });
}

export function markRead(uid, who) {
  const change = who === 'loja' ? { unreadByAdmin: false } : { unreadByUser: false };
  if (!isFirebaseReady) {
    updateDemo((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === uid ? { ...c, ...change } : c)) }));
    return Promise.resolve();
  }
  return setDoc(doc(db, 'conversations', uid), change, { merge: true });
}

/** Para o cliente: true quando o atelier mandou mensagem que ele ainda não leu. */
export function useCustomerUnread(uid) {
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    if (!uid || !isFirebaseReady) return undefined;
    return onSnapshot(doc(db, 'conversations', uid), (d) => setUnread(Boolean(d.data()?.unreadByUser)), () => {});
  }, [uid]);
  return unread;
}
