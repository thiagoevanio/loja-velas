import { useEffect, useRef, useState } from 'react';
import { money, orderNumber } from '../lib/format';
import { paymentErrorMessage, refundPayment } from '../lib/payments';
import { Icon } from './Icon';

/** Janela de reembolso do painel. Devolve tudo ou parte do valor pelo Mercado Pago. */
export default function RefundDialog({ order, onClose }) {
  const pay = order.payment || {};
  const paid = Number(pay.paidAmount) || Number(order.total) || 0;
  const remaining = Math.round((paid - (Number(pay.refundedAmount) || 0)) * 100) / 100;

  const [kind, setKind] = useState('total');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const value = kind === 'total' ? remaining : Number(String(amount).replace(',', '.'));
  const valid = Number.isFinite(value) && value > 0 && value <= remaining + 0.001;
  const fullRefund = valid && Math.abs(value - remaining) < 0.005;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || !confirm) return;
    setBusy(true);
    setError('');
    try {
      const res = await refundPayment({
        orderId: order.id,
        amount: kind === 'total' ? null : value,
        reason: reason.trim(),
        restock: fullRefund && restock,
      });
      setDone(res);
    } catch (err) {
      setError(paymentErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { if (busy) e.preventDefault(); else onClose(); }}>
      {done ? (
        <div className="dialog-body">
          <h2 className="h3">Reembolso feito</h2>
          <p>
            {money(value)} devolvidos para {order.customer?.name}.{' '}
            {done.fullyRefunded ? 'O pedido foi marcado como cancelado.' : 'Foi um reembolso parcial; o pedido continua ativo.'}
          </p>
          <p className="muted small">
            No Pix o dinheiro volta na hora. No cartão, aparece na fatura do cliente em até 2 faturas, conforme o banco.
          </p>
          <div className="dialog-actions">
            <button className="btn btn-dark" onClick={onClose}>Fechar</button>
          </div>
        </div>
      ) : (
        <form className="dialog-body form" onSubmit={submit}>
          <div className="row-between">
            <h2 className="h3">Reembolsar pedido nº {orderNumber(order.id)}</h2>
            <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Fechar"><Icon name="close" /></button>
          </div>
          <p className="muted">
            {order.customer?.name} pagou {money(paid)}
            {pay.refundedAmount ? `, já foram devolvidos ${money(pay.refundedAmount)}` : ''}. Pode devolver até{' '}
            <strong>{money(remaining)}</strong>.
          </p>

          <div className="choice">
            <label className={`choice-item ${kind === 'total' ? 'on' : ''}`}>
              <input type="radio" name="kind" checked={kind === 'total'} onChange={() => setKind('total')} />
              <span><strong>Devolver tudo</strong><small>{money(remaining)}</small></span>
            </label>
            <label className={`choice-item ${kind === 'parcial' ? 'on' : ''}`}>
              <input type="radio" name="kind" checked={kind === 'parcial'} onChange={() => setKind('parcial')} />
              <span><strong>Devolver uma parte</strong><small>Ex.: uma vela que chegou quebrada</small></span>
            </label>
          </div>

          {kind === 'parcial' && (
            <label className="field">
              <span>Valor a devolver (R$)</span>
              <input inputMode="decimal" autoFocus placeholder="ex.: 59,90" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </label>
          )}

          <label className="field">
            <span>Motivo <em>(opcional, só você vê)</em></span>
            <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="ex.: cliente desistiu da compra" />
          </label>

          {fullRefund && order.stockDeducted && (
            <label className="check">
              <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Devolver as velas ao estoque
            </label>
          )}

          <label className="check confirm-check">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            Entendo que o dinheiro sai da minha conta Mercado Pago e o reembolso não pode ser desfeito.
          </label>

          {error && <p className="error">{error}</p>}

          <div className="dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
            <button className="btn btn-danger" disabled={!valid || !confirm || busy}>
              {busy ? 'Reembolsando…' : `Reembolsar ${valid ? money(value) : ''}`}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
