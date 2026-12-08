import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../lib/data';

// Google Analytics 4, só depois que o visitante aceita (LGPD).
const KEY = 'cookies-analise';
const readChoice = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
let loadedId = '';

function loadGa(id) {
  if (loadedId === id) return;
  loadedId = id;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments); // eslint-disable-line prefer-rest-params
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false, anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/** Envia um evento (não faz nada se o Analytics estiver desligado ou recusado). */
export function track(name, params = {}) {
  if (loadedId && typeof window.gtag === 'function') window.gtag('event', name, params);
}

/** Compra concluída (uma vez por pedido). */
export function trackPurchase(order) {
  if (!loadedId || !order?.id) return;
  const key = `ga-compra-${order.id}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    /* ignora */
  }
  track('purchase', {
    transaction_id: order.id,
    value: Number(order.total) || 0,
    currency: 'BRL',
    shipping: Number(order.shipping) || 0,
    coupon: order.coupon?.code || undefined,
    items: (order.items || []).map((i) => ({ item_id: i.id, item_name: i.name, price: Number(i.price) || 0, quantity: Number(i.qty) || 1 })),
  });
}

export default function Analytics() {
  const { gaId } = useSettings();
  const id = /^G-[A-Z0-9]{4,15}$/i.test(String(gaId || '')) ? String(gaId).toUpperCase() : '';
  const [choice, setChoice] = useState(readChoice);
  const { pathname, search } = useLocation();
  const inAdmin = pathname.startsWith('/admin');

  useEffect(() => {
    if (id && choice === 'sim' && !inAdmin) loadGa(id);
  }, [id, choice, inAdmin]);

  useEffect(() => {
    if (!id || choice !== 'sim' || inAdmin) return;
    const t = setTimeout(() => track('page_view', { page_location: window.location.href, page_path: pathname + search, page_title: document.title }), 300);
    return () => clearTimeout(t);
  }, [id, choice, pathname, search, inAdmin]);

  if (!id || choice || inAdmin) return null;
  const decide = (v) => {
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* ignora */
    }
    setChoice(v);
  };
  return (
    <div className="cookie-bar" role="dialog" aria-label="Aviso de cookies">
      <p>
        Usamos cookies de análise (Google Analytics) para entender como o site é usado e melhorar a loja. Nada de propaganda.{' '}
        <Link to="/politicas/privacidade">Saiba mais</Link>
      </p>
      <div>
        <button className="btn btn-ghost btn-sm" onClick={() => decide('nao')}>Recusar</button>
        <button className="btn btn-dark btn-sm" onClick={() => decide('sim')}>Aceitar</button>
      </div>
    </div>
  );
}
