import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { orderNumber, trackingUrl } from './format';
import { sendMessage } from './chat';
import { db, isFirebaseReady } from '../firebase';
import { updateDemo, useDemoState } from './demoStore';

// Pedidos vistos pelo dono da loja. Com o Firebase ligado, lê do Firestore
// em tempo real; no modo demonstração, usa os pedidos de exemplo.

function useLiveOrders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (s) => setOrders(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setOrders([]));
  }, []);
  return orders;
}
const useDemoOrders = () => useDemoState().orders;

/** Todos os pedidos, do mais novo para o mais antigo (null enquanto carrega). */
export const useAllOrders = isFirebaseReady ? useLiveOrders : useDemoOrders;

function useLiveOrder(id) {
  const [state, setState] = useState({ order: null, loading: true });
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'orders', id),
        (d) => setState({ order: d.exists() ? { id: d.id, ...d.data() } : null, loading: false }),
        () => setState({ order: null, loading: false }),
      ),
    [id],
  );
  return state;
}
function useDemoOrder(id) {
  const order = useDemoState().orders.find((o) => o.id === id) || null;
  return { order, loading: false };
}

/** Um pedido pelo id: { order, loading }. */
export const useOrder = isFirebaseReady ? useLiveOrder : useDemoOrder;

export function setOrderStatus(id, status) {
  if (!isFirebaseReady) {
    updateDemo((s) => ({ ...s, orders: s.orders.map((o) => (o.id === id ? { ...o, status } : o)) }));
    return Promise.resolve();
  }
  return updateDoc(doc(db, 'orders', id), { status, [`history.${status}`]: serverTimestamp() });
}

export const CARRIERS = ['Correios PAC', 'Correios SEDEX', 'Jadlog', 'Loggi', 'J&T Express', 'Entrega própria', 'Retirada no atelier'];
export const needsTracking = (carrier) => !['Entrega própria', 'Retirada no atelier'].includes(carrier);

/** Mensagem que o cliente recebe no chat quando o pedido avança. */
function messageFor(order, status, extra) {
  const first = String(order.customer?.name || '').split(' ')[0] || 'tudo bem';
  const n = orderNumber(order.id);
  if (status === 'em_preparo') return `Olá, ${first}! Seu pedido nº ${n} já está sendo preparado com carinho. Avisamos por aqui assim que ele for enviado.`;
  if (status === 'enviado') {
    if (extra.carrier === 'Retirada no atelier') return `Olá, ${first}! Seu pedido nº ${n} está pronto para retirada no atelier. Combine o horário por aqui.`;
    if (!extra.trackingCode) return `Olá, ${first}! Seu pedido nº ${n} saiu para entrega (${extra.carrier}).`;
    return `Olá, ${first}! Seu pedido nº ${n} foi enviado por ${extra.carrier}.\nCódigo de rastreio: ${extra.trackingCode}\nAcompanhe: ${trackingUrl(extra.trackingCode)}`;
  }
  if (status === 'entregue') return `Olá, ${first}! Seu pedido nº ${n} foi entregue. Esperamos que você ame as velas! Qualquer dúvida, é só responder aqui.`;
  return '';
}

/**
 * Avança o pedido (em preparo, enviado, entregue), grava a data de cada etapa
 * e, se `notify`, manda uma mensagem automática para o cliente no chat do site.
 */
export async function advanceOrder(order, status, { carrier = '', trackingCode = '', notify = true } = {}) {
  const extra = status === 'enviado' ? { carrier, trackingCode: trackingCode.trim().toUpperCase() } : {};
  if (!isFirebaseReady) {
    updateDemo((s) => ({ ...s, orders: s.orders.map((o) => (o.id === order.id ? { ...o, status, ...extra } : o)) }));
    return;
  }
  await updateDoc(doc(db, 'orders', order.id), { status, ...extra, [`history.${status}`]: serverTimestamp() });
  const text = notify ? messageFor(order, status, extra) : '';
  if (text && order.uid) {
    await sendMessage(order.uid, 'loja', text, { name: order.customer?.name || '', email: order.customer?.email || '' }).catch(() => {});
  }
}
