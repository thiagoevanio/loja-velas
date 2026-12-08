import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { ORDER_STATUS } from '../config';
import { addressLines, money, orderNumber, shortDate, toDate, trackingUrl } from '../lib/format';
import { paymentMethodLabel, shippingName, syncPayment } from '../lib/payments';
import ShippingOptions from '../components/ShippingOptions';
import PaymentForm from '../components/PaymentForm';
import { Icon } from '../components/Icon';
import { useSettings } from '../lib/data';
import { pixDiscountFor, pixPercent } from '../lib/pricing';
import { trackPurchase } from '../components/Analytics';

const STEPS = [
  { key: 'aguardando_pagamento', label: 'Pedido feito' },
  { key: 'pago', label: 'Pagamento aprovado' },
  { key: 'em_preparo', label: 'Em preparo' },
  { key: 'enviado', label: 'Enviado' },
  { key: 'entregue', label: 'Entregue' },
];

/** Data em que o pedido chegou em cada etapa (ex.: "16 nov., 14:20"). */
function stepDate(order, key) {
  const raw = key === 'aguardando_pagamento' ? order.createdAt : key === 'pago' ? order.paidAt || order.history?.pago : order.history?.[key];
  const d = toDate(raw);
  return d ? d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
}

function useCountdown(iso) {
  const [left, setLeft] = useState(() => (iso ? new Date(iso) - Date.now() : 0));
  useEffect(() => {
    if (!iso) return undefined;
    const t = setInterval(() => setLeft(new Date(iso) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  return Math.max(0, left);
}

export default function OrderDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const [order, setOrder] = useState(undefined);

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'orders', id),
        (d) => setOrder(d.exists() ? { id: d.id, ...d.data() } : null),
        () => setOrder(null),
      ),
    [id],
  );

  const pay = order?.payment || {};
  const pixOpen = order?.status === 'aguardando_pagamento' && pay.method === 'pix' && pay.status === 'pending' && pay.pix?.qrCode;
  const left = useCountdown(pixOpen ? pay.pix.expiresAt : null);

  // Enquanto o Pix está aberto, confere de tempos em tempos (além do aviso automático).
  useEffect(() => {
    if (!pixOpen) return undefined;
    const tick = () => document.visibilityState === 'visible' && syncPayment(id).catch(() => {});
    const t = setInterval(tick, 8000);
    return () => clearInterval(t);
  }, [pixOpen, id]);

  // Google Analytics (se ligado e aceito): registra a compra uma vez quando o pagamento é aprovado.
  const isPaid = ['pago', 'em_preparo', 'enviado', 'entregue'].includes(order?.status);
  useEffect(() => {
    if (isPaid) trackPurchase(order);
  }, [isPaid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (order === undefined) return <div className="page-loading"><span className="spinner" /></div>;
  if (order === null)
    return (
      <div className="container page center">
        <h1 className="h1">Pedido não encontrado</h1>
        <Link to="/pedidos" className="btn btn-outline">Meus pedidos</Link>
      </div>
    );

  const cancelled = order.status === 'cancelado';
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.key === order.status));
  const paid = ['pago', 'em_preparo', 'enviado', 'entregue'].includes(order.status);
  const expired = pixOpen && left === 0;
  const needsPayment = order.status === 'aguardando_pagamento' && (!pixOpen || expired) && pay.status !== 'in_process';

  return (
    <div className="container page narrow-page order-page">
      <Link to="/pedidos" className="link-back"><Icon name="back" size={16} /> Meus pedidos</Link>

      <header className="order-hero">
        <div>
          <p className="muted small">Pedido nº {orderNumber(order.id)} · {shortDate(order.createdAt)}</p>
          <h1 className="h2">
            {cancelled ? 'Pedido cancelado' : paid ? (state?.justPaid ? 'Pagamento aprovado!' : ORDER_STATUS[order.status]) : pixOpen && !expired ? 'Falta só pagar o Pix' : pay.status === 'in_process' ? 'Pagamento em análise' : 'Aguardando pagamento'}
          </h1>
          {paid && state?.justPaid && <p className="lead">Obrigado pela compra! Você vai receber as novidades do pedido por aqui.</p>}
        </div>
        <span className={`status status-${order.status}`}>{ORDER_STATUS[order.status]}</span>
      </header>

      {!cancelled && (
        <ol className="timeline" aria-label="Andamento do pedido">
          {STEPS.map((s, i) => (
            <li key={s.key} className={i < stepIndex ? 'done' : i === stepIndex ? (paid || i > 0 ? 'done current' : 'current') : ''}>
              <span className="dot-step">{i <= stepIndex && (paid || i === 0) ? <Icon name="check" size={14} /> : null}</span>
              <span className="tl-label">
                {s.label}
                {i <= stepIndex && stepDate(order, s.key) && <><br /><span className="tl-date">{stepDate(order, s.key)}</span></>}
              </span>
            </li>
          ))}
        </ol>
      )}

      {(order.status === 'enviado' || order.status === 'entregue') && order.carrier && (
        <section className="track-box">
          <Icon name="truck" size={28} />
          <div>
            <p className="muted small">{order.status === 'entregue' ? 'Entregue' : 'Enviado'} por {order.carrier}</p>
            {order.trackingCode ? (
              <p className="track-code">{order.trackingCode}</p>
            ) : (
              <p>{order.carrier === 'Retirada no atelier' ? 'Pronto para retirada. Combine o horário pelo chat.' : 'Saiu para entrega.'}</p>
            )}
          </div>
          {order.trackingCode && (
            <a className="btn btn-dark" href={trackingUrl(order.trackingCode)} target="_blank" rel="noreferrer">
              Rastrear pedido <Icon name="external" size={16} />
            </a>
          )}
        </section>
      )}

      {pixOpen && !expired && (
        <section className="pix-box">
          <div className="pix-qr">
            {pay.pix.qrCodeBase64 ? <img src={`data:image/png;base64,${pay.pix.qrCodeBase64}`} alt="QR Code do Pix" /> : null}
          </div>
          <div className="pix-info">
            <p className="pix-amount">{money(order.total)}</p>
            <p className="pix-timer"><Icon name="clock" size={16} /> Expira em {String(Math.floor(left / 60000)).padStart(2, '0')}:{String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}</p>
            <ol className="pix-steps">
              <li>Abra o app do seu banco e escolha <strong>Pix</strong>.</li>
              <li>Escaneie o QR Code ou use o <strong>Pix copia e cola</strong>.</li>
              <li>Pronto: a confirmação aparece aqui sozinha.</li>
            </ol>
            <CopyCode code={pay.pix.qrCode} />
            <p className="pix-waiting"><span className="spinner" /> Aguardando a confirmação do pagamento…</p>
          </div>
        </section>
      )}

      {needsPayment && (
        <section className="step">
          <div className="step-head">
            <h2 className="h3">{expired || pay.status === 'expired' ? 'O Pix expirou. Escolha como pagar' : pay.status === 'rejected' ? 'O pagamento não foi aprovado. Tente de novo' : 'Pagar o pedido'}</h2>
          </div>
          <RepayWithShipping order={order} />
        </section>
      )}

      <div className="order-grid">
        <section className="panel">
          <div className="row-between">
            <h2 className="h3">Itens</h2>
            {['pago', 'em_preparo', 'enviado', 'entregue'].includes(order.status) && (
              <Link to="/avaliacoes" className="link-btn">★ Avaliar as velas</Link>
            )}
          </div>
          <ul className="order-items">
            {order.items.map((i) => (
              <li key={i.id}><span>{i.qty}× {i.name}</span><span>{money(i.price * i.qty)}</span></li>
            ))}
            <li className="muted">
              <span>Frete{order.shippingService ? ` · ${shippingName(order.shippingService)}` : ''}</span>
              <span>{order.shipping == null ? 'a combinar' : order.shipping === 0 ? 'Grátis' : money(order.shipping)}</span>
            </li>
          </ul>
          {order.coupon?.code && <p className="muted small">Cupom <strong>{order.coupon.code}</strong>: − {money(order.coupon.discount || 0)}</p>}
          {order.gift && (
            <p className="muted small">🎁 {order.gift.wrap ? `Embalagem de presente${order.gift.price ? ` (${money(order.gift.price)})` : ''}` : 'Cartão'}{order.gift.message ? ` · mensagem: “${order.gift.message}”` : ''}</p>
          )}
          {order.discount > 0 && (
            <p className="muted small">Já com {order.pixDiscount}% de desconto no Pix (economia de {money(order.discount)}).</p>
          )}
          <div className="row-between total"><span>Total</span><span>{money(order.total)}</span></div>
          {paid && pay.method && (
            <p className="muted small pay-line">
              Pago com {paymentMethodLabel(pay)}{pay.paidAmount > order.total + 0.01 ? ` (total com juros: ${money(pay.paidAmount)})` : ''}
              {order.paidAt ? ` em ${toDate(order.paidAt).toLocaleDateString('pt-BR')}` : ''}.
            </p>
          )}
        </section>
        <section className="panel">
          <h2 className="h3">Entrega</h2>
          <p><strong>{order.customer?.name}</strong></p>
          <p className="muted">{addressLines(order.address).map((l) => <span key={l}>{l}<br /></span>)}</p>
          <Link to="/mensagens" className="link-btn">Falar com o atelier sobre este pedido</Link>
        </section>
      </div>
    </div>
  );
}

function CopyCode({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <div className="pix-copy">
      <input readOnly value={code} onFocus={(e) => e.target.select()} aria-label="Código Pix copia e cola" />
      <button type="button" className="btn btn-dark" onClick={copy}>
        <Icon name={copied ? 'check' : 'copy'} size={18} /> {copied ? 'Copiado!' : 'Copiar código'}
      </button>
    </div>
  );
}

/** Pagar de novo um pedido: confirma o frete (recalculado pelo CEP) e mostra o pagamento. */
function RepayWithShipping({ order }) {
  const [ship, setShip] = useState(order.shippingService || null);
  const [status, setStatus] = useState({ active: false, loading: true, error: '' });
  const settings = useSettings();
  const items = order.items.map((i) => ({ ...i, price: i.listPrice ?? i.price }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const byCep = status.active;
  const total = byCep ? subtotal + (ship ? ship.price : 0) : subtotal + (order.shipping || 0);
  const pixPct = pixPercent(settings);
  const ready = !status.loading && (!byCep || ship);

  return (
    <>
      <ShippingOptions cep={order.address?.cep} items={items} value={ship} onChange={setShip} onStatus={setStatus} />
      {ready ? (
        <PaymentForm
          total={total}
          pixPct={pixPct}
          pixDiscount={pixDiscountFor(items, pixPct)}
          ensureOrder={async () => order.id}
          onResult={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          holderName={order.customer?.name || ''}
          shippingServiceId={byCep ? ship?.id : undefined}
          couponCode={order.coupon?.code || null}
          gift={order.gift ? { wrap: order.gift.wrap === true, message: order.gift.message || '' } : null}
        />
      ) : (
        <p className="muted">{status.loading ? 'Calculando o frete…' : 'Escolha uma forma de envio para pagar.'}</p>
      )}
    </>
  );
}
