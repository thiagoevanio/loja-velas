import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ORDER_STATUS } from '../config';
import { money, orderNumber, shortDate, toDate } from '../lib/format';
import { paymentLabel } from '../lib/payments';
import { Icon } from '../components/Icon';

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState(null);
  const [params] = useSearchParams();

  useEffect(() => {
    const q = query(collection(db, 'orders'), where('uid', '==', user.uid));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
      setOrders(list);
    }, () => setOrders([]));
  }, [user.uid]);

  // Links antigos (?pedido=...) vão direto para a página do pedido.
  const legacy = params.get('pedido');
  if (legacy) return <Navigate to={`/pedidos/${legacy}`} replace />;

  return (
    <div className="container page narrow-page">
      <header className="page-head">
        <h1 className="h1">Meus pedidos</h1>
      </header>

      {!orders ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : !orders.length ? (
        <div className="empty">
          <p>Você ainda não fez nenhum pedido.</p>
          <Link to="/loja" className="btn btn-outline">Explorar velas</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => {
            const waiting = o.status === 'aguardando_pagamento';
            const pixOpen = waiting && o.payment?.method === 'pix' && o.payment?.status === 'pending';
            const count = o.items.reduce((s, i) => s + i.qty, 0);
            return (
              <li key={o.id}>
                <Link to={`/pedidos/${o.id}`} className="panel order order-link">
                  <div className="row-between">
                    <div>
                      <p className="muted small">Pedido nº {orderNumber(o.id)} · {shortDate(o.createdAt)}</p>
                      <strong>{o.items.map((i) => i.name).join(', ')}</strong>
                    </div>
                    <span className={`status status-${o.status}`}>{ORDER_STATUS[o.status] || o.status}</span>
                  </div>
                  <div className="row-between order-foot">
                    <span className="muted small">
                      {count} {count === 1 ? 'item' : 'itens'} · {money(o.total)}
                      {o.payment?.status && !waiting ? ` · ${paymentLabel(o.payment)}` : ''}
                    </span>
                    <span className="link-arrow">
                      {pixOpen ? 'Ver QR Code do Pix' : waiting ? 'Pagar agora' : 'Ver pedido'} <Icon name="arrow" size={16} />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
