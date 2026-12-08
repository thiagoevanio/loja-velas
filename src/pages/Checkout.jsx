import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';
import { useSettings } from '../lib/data';
import { checkCoupon, shippingFor, shippingName } from '../lib/payments';
import ShippingOptions from '../components/ShippingOptions';
import CandleArt from '../components/CandleArt';
import PaymentForm from '../components/PaymentForm';
import { pixDiscountFor, pixPercent } from '../lib/pricing';
import { Icon } from '../components/Icon';

const KEY = 'checkout-pedido';
// O pedido é reaproveitado enquanto a sacola não muda (o frete o servidor recalcula).
const signature = (items) => JSON.stringify(items.map((i) => [i.key, i.qty]));

export default function Checkout() {
  const { user, profile, profileComplete } = useAuth();
  const { items, subtotal, clear } = useCart();
  const settings = useSettings();
  const [note, setNote] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [ship, setShip] = useState(null);
  const [payMethod, setPayMethod] = useState('pix');
  const [shipStatus, setShipStatus] = useState({ active: false, loading: true, error: '' });
  const navigate = useNavigate();
  const creating = useRef(null);
  // Cupom e presente
  const [coupon, setCoupon] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMsg, setGiftMsg] = useState('');
  const sigNow = signature(items);
  useEffect(() => {
    // Mudou a sacola: o desconto do cupom precisa ser conferido de novo.
    setCoupon(null);
  }, [sigNow]);

  if (!profileComplete) return <Navigate to="/perfil" replace state={{ from: '/finalizar', welcome: true }} />;

  if (!items.length)
    return (
      <div className="container page center">
        <h1 className="h1">Sua sacola está vazia</h1>
        <Link to="/loja" className="btn btn-outline">Explorar velas</Link>
      </div>
    );

  const a = profile.address;
  const byCep = shipStatus.active; // frete calculado pelo CEP (Melhor Envio)
  const baseShipping = byCep ? (ship ? ship.price : null) : shippingFor(subtotal, settings);
  const couponOff = coupon?.discount || 0;
  const shipping = coupon?.freeShipping && baseShipping !== null ? 0 : baseShipping;
  const pixPct = pixPercent(settings);
  // Mesma conta do servidor: o Pix vale sobre o valor das velas já com cupom.
  const pixOff = couponOff ? Math.round((subtotal - couponOff) * pixPct) / 100 : pixDiscountFor(items, pixPct);
  const giftOn = settings.gift?.enabled === true;
  const giftPrice = giftOn && giftWrap ? Number(settings.gift?.price) || 0 : 0;
  const gift = (giftOn && giftWrap) || giftMsg.trim() ? { wrap: giftOn && giftWrap, message: giftMsg.trim() } : null;
  const fullTotal = subtotal - couponOff + (shipping || 0) + giftPrice;
  const total = payMethod === 'pix' ? fullTotal - pixOff : fullTotal;

  const applyCoupon = async (e) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase().replace(/\s+/g, '');
    if (!code) return;
    setCouponBusy(true);
    setCouponMsg('');
    try {
      const c = await checkCoupon(code, items);
      setCoupon(c);
      setCouponMsg('');
    } catch (err) {
      setCoupon(null);
      setCouponMsg(['functions/failed-precondition', 'functions/invalid-argument'].includes(err?.code) ? err.message : 'Não foi possível conferir o cupom agora.');
    } finally {
      setCouponBusy(false);
    }
  };
  const count = items.reduce((s, i) => s + i.qty, 0);
  const shipReady = !shipStatus.loading && (!byCep || Boolean(ship));
  const shipText = byCep
    ? ship ? (ship.free ? 'Grátis' : money(ship.price)) : '—'
    : shipping === null ? 'a combinar' : shipping === 0 ? 'Grátis' : money(shipping);

  // Registra o pedido uma única vez por sacola (se o cartão for recusado e o
  // cliente tentar de novo, usamos o mesmo pedido).
  const ensureOrder = async () => {
    const sig = signature(items);
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (saved?.sig === sig && saved?.uid === user.uid) return saved.id;
    } catch {
      /* sem armazenamento: cria normalmente */
    }
    if (creating.current) return creating.current;
    creating.current = addDoc(collection(db, 'orders'), {
      uid: user.uid,
      customer: { name: profile.name, email: user.email, phone: profile.phone },
      address: a,
      items: items.map(({ id, variant, name, price, qty, image }) => ({ id, variant: variant || null, name, price, qty, image })),
      subtotal,
      shipping,
      total: fullTotal,
      note: note.trim(),
      status: 'aguardando_pagamento',
      createdAt: serverTimestamp(),
    }).then((ref) => {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ id: ref.id, sig, uid: user.uid }));
      } catch {
        /* ignora */
      }
      return ref.id;
    });
    try {
      return await creating.current;
    } finally {
      creating.current = null;
    }
  };

  const onResult = (orderId) => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignora */
    }
    clear();
    navigate(`/pedidos/${orderId}`, { replace: true, state: { justPaid: true } });
  };

  return (
    <div className="checkout-page">
      <div className="container">
        <header className="checkout-head">
          <Link to="/loja" className="link-back"><Icon name="back" size={16} /> Continuar comprando</Link>
          <h1 className="h2">Finalizar compra</h1>
        </header>

        <button className="summary-toggle" onClick={() => setShowSummary((v) => !v)} aria-expanded={showSummary}>
          <span><Icon name="bag" size={18} /> {showSummary ? 'Ocultar resumo' : 'Ver resumo do pedido'}</span>
          <strong>{money(total)}</strong>
        </button>

        <div className="checkout">
          <div className="checkout-main">
            <section className="step">
              <div className="step-head">
                <span className="step-n">1</span>
                <h2 className="h3">Entrega</h2>
                <Link to="/perfil" state={{ from: '/finalizar' }} className="link-muted">Alterar</Link>
              </div>
              <div className="address-card">
                <Icon name="pin" size={20} />
                <div>
                  <p><strong>{profile.name}</strong> · {profile.phone}</p>
                  <p className="muted">
                    {a.street}, {a.number}{a.complement ? ` — ${a.complement}` : ''}<br />
                    {a.neighborhood}, {a.city} / {a.state} · CEP {a.cep}
                  </p>
                </div>
              </div>
              <h3 className="ship-title">Forma de envio</h3>
              <ShippingOptions cep={a.cep} items={items} value={ship} onChange={setShip} onStatus={setShipStatus} />
              {!shipStatus.loading && !byCep && (
                <div className="shipping-line">
                  <Icon name="truck" size={20} />
                  <div>
                    <strong>{shipping === null ? 'Frete a combinar' : shipping === 0 ? 'Frete grátis' : `Frete ${money(shipping)}`}</strong>
                    <p className="muted small">
                      {shipping === null ? 'Entramos em contato pelo WhatsApp para combinar a entrega.' : 'Enviamos em até 2 dias úteis após a confirmação do pagamento.'}
                    </p>
                  </div>
                </div>
              )}
              <div className="gift-box">
                {giftOn && (
                  <label className="gift-check">
                    <input type="checkbox" checked={giftWrap} onChange={(e) => setGiftWrap(e.target.checked)} />
                    <Icon name="gift" size={20} />
                    <span>
                      <strong>Embalar para presente</strong>
                      <small>{Number(settings.gift?.price) > 0 ? `+ ${money(Number(settings.gift.price))}` : 'Grátis'} · {settings.gift?.description || 'caixa especial com laço'}</small>
                    </span>
                  </label>
                )}
                <label className="field gift-msg">
                  <span>Cartão com mensagem (grátis, opcional)</span>
                  <textarea rows={2} maxLength={300} value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} placeholder="Ex.: Feliz aniversário, mãe! Com amor, Ana." />
                </label>
              </div>
              <details className="note-box">
                <summary>Adicionar observação (presente, cartão com mensagem…)</summary>
                <textarea className="textarea" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: é presente, embalar e incluir cartão: Feliz aniversário!" />
              </details>
            </section>

            <section className="step">
              <div className="step-head">
                <span className="step-n">2</span>
                <h2 className="h3">Pagamento</h2>
              </div>
              {shipReady ? (
                <PaymentForm total={fullTotal} pixDiscount={pixOff} pixPct={pixPct} onMethodChange={setPayMethod} ensureOrder={ensureOrder} onResult={onResult} holderName={profile.name} shippingServiceId={byCep ? ship?.id : undefined} couponCode={coupon?.code || null} gift={gift} />
              ) : (
                <p className="muted">{shipStatus.loading ? 'Calculando o frete…' : 'Escolha uma forma de envio para liberar o pagamento.'}</p>
              )}
            </section>
          </div>

          <aside className={`summary ${showSummary ? 'open' : ''}`}>
            <h2 className="h3">Resumo · {count} {count === 1 ? 'item' : 'itens'}</h2>
            <ul className="summary-items">
              {items.map((i) => (
                <li key={i.key}>
                  <div className="summary-thumb">
                    {i.image ? <img src={i.image} alt="" /> : <CandleArt color={i.color} lit={false} />}
                    <span>{i.qty}</span>
                  </div>
                  <p>{i.name}{i.size && <small className="muted"><br />{i.size}</small>}</p>
                  <p>{money(i.price * i.qty)}</p>
                </li>
              ))}
            </ul>
            <form className="coupon-form" onSubmit={applyCoupon}>
              {coupon ? (
                <div className="coupon-on">
                  <Icon name="tag" size={16} />
                  <span><strong>{coupon.code}</strong> aplicado{coupon.freeShipping ? ' · frete grátis' : ''}</span>
                  <button type="button" className="link-muted" onClick={() => { setCoupon(null); setCouponInput(''); }}>remover</button>
                </div>
              ) : (
                <div className="coupon-row">
                  <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Cupom de desconto" aria-label="Cupom de desconto" maxLength={30} />
                  <button className="btn btn-ghost btn-sm" disabled={couponBusy || !couponInput.trim()}>{couponBusy ? '…' : 'Aplicar'}</button>
                </div>
              )}
              {couponMsg && <p className="error small">{couponMsg}</p>}
            </form>
            <div className="row-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            {couponOff > 0 && (
              <div className="row-between discount"><span>Cupom {coupon.code}</span><span>− {money(couponOff)}</span></div>
            )}
            <div className="row-between">
              <span>Frete{byCep && ship ? ` · ${shippingName(ship)}` : ''}</span>
              <span>{coupon?.freeShipping && baseShipping !== null ? 'Grátis (cupom)' : shipText}</span>
            </div>
            {giftPrice > 0 && (
              <div className="row-between"><span>Embalagem de presente</span><span>{money(giftPrice)}</span></div>
            )}
            {payMethod === 'pix' && pixOff > 0 && (
              <div className="row-between discount"><span>Desconto Pix ({pixPct}%)</span><span>− {money(pixOff)}</span></div>
            )}
            <div className="row-between total"><span>Total</span><span>{money(total)}</span></div>
            <ul className="trust">
              <li><Icon name="lock" size={16} /> Pagamento seguro via Mercado Pago</li>
              <li><Icon name="truck" size={16} /> Envio para todo o Brasil</li>
              <li><Icon name="chat" size={16} /> Atendimento pelo site e WhatsApp</li>
              <li><Icon name="check" size={16} /> 7 dias para desistir da compra</li>
            </ul>
            <p className="checkout-legal">
              Ao pagar, você concorda com os <Link to="/politicas/termos-de-uso" target="_blank">Termos de uso</Link>, a{' '}
              <Link to="/politicas/trocas-e-devolucoes" target="_blank">Política de trocas</Link> e a{' '}
              <Link to="/politicas/privacidade" target="_blank">Política de privacidade</Link>.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
