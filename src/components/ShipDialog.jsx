import { useEffect, useRef, useState } from 'react';
import { advanceOrder, CARRIERS, needsTracking } from '../lib/orders';
import { orderNumber } from '../lib/format';
import { Icon } from './Icon';

/** Janela "Marcar como enviado": transportadora, código de rastreio e aviso ao cliente. */
export default function ShipDialog({ order, onClose }) {
  const [carrier, setCarrier] = useState(order.carrier || 'Correios PAC');
  const [code, setCode] = useState(order.trackingCode || '');
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  const tracking = needsTracking(carrier);
  const codeOk = !tracking || code.trim().length >= 6;

  const submit = async (e) => {
    e.preventDefault();
    if (!codeOk) return;
    setBusy(true);
    setError('');
    try {
      await advanceOrder(order, 'enviado', { carrier, trackingCode: tracking ? code : '', notify });
      onClose();
    } catch {
      setError('Não foi possível salvar. Confira sua conexão e tente de novo.');
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { if (busy) e.preventDefault(); else onClose(); }}>
      <form className="dialog-body form" onSubmit={submit}>
        <div className="row-between">
          <h2 className="h3">Enviar pedido nº {orderNumber(order.id)}</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Fechar"><Icon name="close" /></button>
        </div>
        <p className="muted">Para {order.customer?.name} · {order.address?.city}/{order.address?.state}</p>

        <label className="field">
          <span>Como vai ser entregue</span>
          <select value={carrier} onChange={(e) => setCarrier(e.target.value)}>
            {CARRIERS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>

        {tracking && (
          <label className="field">
            <span>Código de rastreio</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ex.: AB123456789BR"
              autoFocus
              autoComplete="off"
            />
            <small className="muted">Está no comprovante da postagem ou na etiqueta.</small>
          </label>
        )}

        <label className="check">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          Avisar o cliente com uma mensagem automática no site
        </label>

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn btn-dark" disabled={busy || !codeOk}>{busy ? 'Salvando…' : 'Marcar como enviado'}</button>
        </div>
      </form>
    </dialog>
  );
}
