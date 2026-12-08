import { useState } from 'react';
import { Link } from 'react-router-dom';
import { advanceOrder, setOrderStatus, useAllOrders } from '../../lib/orders';
import { ORDER_STATUS } from '../../config';
import { addressLines, dateTime, money, orderNumber, trackingUrl, whatsappLink } from '../../lib/format';
import { Icon } from '../../components/Icon';
import { meLabel, paymentLabel } from '../../lib/payments';
import RefundDialog from '../../components/RefundDialog';
import ShipDialog from '../../components/ShipDialog';

export default function AdminOrders() {
  const orders = useAllOrders();
  const [filter, setFilter] = useState('todos');
  const [open, setOpen] = useState(null);
  const [refunding, setRefunding] = useState(null);
  const [shipping, setShipping] = useState(null);

  const list = (orders || []).filter((o) => filter === 'todos' || o.status === filter);

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Pedidos</h1>
        <select className="select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por situação">
          <option value="todos">Todos</option>
          {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </header>

      {refunding && <RefundDialog order={refunding} onClose={() => setRefunding(null)} />}
      {shipping && <ShipDialog order={shipping} onClose={() => setShipping(null)} />}

      {!orders ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : !list.length ? (
        <p className="muted">Nenhum pedido.</p>
      ) : (
        <ul className="order-list">
          {list.map((o) => {
            const wa = whatsappLink(o.customer?.phone);
            return (
              <li key={o.id} className="panel order">
                <div className="order-row">
                  <button className="order-summary" onClick={() => setOpen(open === o.id ? null : o.id)} aria-expanded={open === o.id}>
                    <div>
                      <p className="muted small">nº {orderNumber(o.id)} · {dateTime(o.createdAt)}</p>
                      <strong>{o.customer?.name}</strong>
                      {o.payment?.status && <p className="muted small pay-info">{paymentLabel(o.payment)}{o.payment.test ? " · teste" : ""}</p>}
                    </div>
                    <span className={`status status-${o.status}`}>{ORDER_STATUS[o.status]}</span>
                    <strong>{money(o.total)}</strong>
                  </button>
                  <Link className="btn btn-ghost btn-sm" to={`/admin/pedidos/${o.id}/ficha`}>
                    <Icon name="print" size={18} /> Ficha
                  </Link>
                </div>

                {open === o.id && (
                  <div className="order-detail">
                    <div>
                      <h4 className="label">Itens</h4>
                      <ul className="order-items">
                        {o.items.map((i) => <li key={i.id}><span>{i.qty}× {i.name}</span><span>{money(i.price * i.qty)}</span></li>)}
                      </ul>
                      {o.shipping != null && <p className="muted small">Frete: {o.shipping === 0 ? "grátis" : money(o.shipping)}</p>}
                      {o.payment?.paymentId && (
                        <>
                          <h4 className="label">Pagamento (Mercado Pago)</h4>
                          <p className="muted">{paymentLabel(o.payment)}<br />Nº da operação: {o.payment.paymentId}</p>
                          {o.payment.status === "approved" && o.payment.amountOk === false && (
                            <p className="pay-alert">Atenção: o valor pago é diferente do total do pedido. Confira no Mercado Pago antes de enviar.</p>
                          )}
                          {o.payment.refunds?.length > 0 && (
                            <ul className="refund-list">
                              {o.payment.refunds.map((r) => (
                                <li key={r.at}>
                                  Reembolso de {money(r.amount)} em {new Date(r.at).toLocaleDateString('pt-BR')}
                                  {r.reason ? ` · ${r.reason}` : ''}
                                </li>
                              ))}
                            </ul>
                          )}
                          {['approved', 'partially_refunded'].includes(o.payment.status) && (
                            <button className="btn btn-ghost btn-sm refund-btn" onClick={() => setRefunding(o)}>
                              Fazer reembolso
                            </button>
                          )}
                        </>
                      )}
                      {o.gift && (
                        <p className="gift-flag">🎁 <strong>{o.gift.wrap ? 'Embalar para presente' : 'Incluir cartão'}</strong>{o.gift.message ? ` · “${o.gift.message}”` : ''}</p>
                      )}
                      {o.coupon?.code && <p className="muted small">Cupom {o.coupon.code} (− {money(o.coupon.discount || 0)})</p>}
                      {o.note && (<><h4 className="label">Observação do cliente</h4><p>{o.note}</p></>)}
                    </div>
                    <div>
                      <h4 className="label">Cliente</h4>
                      <p>
                        {o.customer?.name}<br />
                        <span className="muted">{o.customer?.email}<br />{o.customer?.phone}</span>
                      </p>
                      {wa && <a className="link-btn" href={wa} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
                      <h4 className="label">Entregar em</h4>
                      <p className="muted">
                        {addressLines(o.address).map((l) => <span key={l}>{l}<br /></span>)}
                      </p>
                      <h4 className="label">Próximo passo</h4>
                      <NextStep order={o} onShip={() => setShipping(o)} />
                      {o.trackingCode && (
                        <p className="muted small tracking-admin">
                          {o.carrier} · <strong>{o.trackingCode}</strong>{' '}
                          <a className="link-btn" href={trackingUrl(o.trackingCode)} target="_blank" rel="noreferrer">rastrear</a>
                          {' · '}
                          <button className="link-btn" onClick={() => setShipping(o)}>editar</button>
                        </p>
                      )}
                      {['pago', 'em_preparo', 'enviado'].includes(o.status) && <LabelBox order={o} />}
                      <details className="manual-status">
                        <summary>Mudar a situação manualmente</summary>
                        <select className="select" value={o.status} onChange={(e) => setOrderStatus(o.id, e.target.value)} aria-label="Situação do pedido">
                          {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <p className="muted small">Aqui não envia mensagem ao cliente. Use para corrigir algum engano.</p>
                      </details>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Botões do próximo passo do pedido, conforme a situação atual. */
function NextStep({ order, onShip }) {
  const [busy, setBusy] = useState(false);
  const go = async (status, question) => {
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      await advanceOrder(order, status, { notify: true });
    } finally {
      setBusy(false);
    }
  };

  if (order.status === 'aguardando_pagamento') return <p className="muted small">Aguardando o pagamento do cliente. Quando for pago, a situação muda sozinha.</p>;
  if (order.status === 'cancelado') return <p className="muted small">Pedido cancelado.</p>;
  if (order.status === 'entregue') return <p className="muted small">Pedido concluído: entregue ao cliente.</p>;

  return (
    <div className="next-steps">
      {order.status === 'pago' && (
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => go('em_preparo', 'Marcar como "Em preparo"? O cliente recebe uma mensagem avisando.')}>
          Começar a preparar
        </button>
      )}
      {(order.status === 'pago' || order.status === 'em_preparo') && (
        <button className="btn btn-dark btn-sm" disabled={busy} onClick={onShip}>Marcar como enviado</button>
      )}
      {order.status === 'enviado' && (
        <button className="btn btn-dark btn-sm" disabled={busy} onClick={() => go('entregue', 'Confirmar que o pedido foi entregue? O cliente recebe uma mensagem.')}>
          Marcar como entregue
        </button>
      )}
      <p className="muted small">O cliente vê cada etapa na página do pedido e recebe uma mensagem no chat do site.</p>
    </div>
  );
}

/** Etiqueta do Melhor Envio: preparar (grátis) → pagar com o saldo e gerar → imprimir → rastreio. */
function LabelBox({ order }) {
  const label = order.label || null;
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const run = async (action, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setMsg('');
    try {
      const r = await meLabel(action, order.id);
      if ((action === 'buy' || action === 'print') && r.url) window.open(r.url, '_blank', 'noopener');
      if (action === 'track') setMsg(r.tracking ? `Rastreio: ${r.tracking} (já salvo no pedido)` : 'O código de rastreio ainda não saiu. Tente de novo depois de postar.');
      if (action === 'cart') setMsg('Etiqueta preparada no carrinho do Melhor Envio. Nada foi cobrado ainda.');
    } catch (e) {
      setMsg(e?.message || 'Não foi possível falar com o Melhor Envio.');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="label-box">
      <h4 className="label">Etiqueta Melhor Envio</h4>
      {!label ? (
        <button className="btn btn-outline btn-sm" disabled={!!busy} onClick={() => run('cart')}>
          {busy ? 'Preparando…' : 'Preparar etiqueta'}
        </button>
      ) : label.status === 'cart' ? (
        <div className="label-actions">
          <span className="small">No carrinho do Melhor Envio{label.price ? ` · ${money(label.price)}` : ''}</span>
          <button
            className="btn btn-dark btn-sm"
            disabled={!!busy}
            onClick={() => run('buy', `Pagar ${label.price ? money(label.price) : 'a etiqueta'} com o saldo da sua carteira do Melhor Envio e gerar a etiqueta?\n\nO valor sai do saldo do Melhor Envio (não do cliente).`)}
          >
            {busy === 'buy' ? 'Gerando…' : 'Pagar e gerar etiqueta'}
          </button>
          <button className="link-muted small" disabled={!!busy} onClick={() => run('cancel', 'Tirar esta etiqueta do carrinho do Melhor Envio?')}>remover</button>
        </div>
      ) : (
        <div className="label-actions">
          <span className="small">Etiqueta {label.status === 'generated' || label.status === 'released' ? 'gerada' : label.status === 'posted' ? 'postada' : label.status}{label.tracking ? ` · ${label.tracking}` : ''}</span>
          <button className="btn btn-dark btn-sm" disabled={!!busy} onClick={() => run('print')}>{busy === 'print' ? 'Abrindo…' : 'Imprimir etiqueta'}</button>
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => run('track')}>{busy === 'track' ? 'Buscando…' : 'Buscar rastreio'}</button>
        </div>
      )}
      {msg && <p className="small form-msg">{msg}</p>}
    </div>
  );
}
