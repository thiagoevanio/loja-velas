import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../firebase';
import { money } from '../../lib/format';
import { Icon } from '../../components/Icon';

const EMPTY = { code: '', type: 'percent', value: '10', minSubtotal: '', maxUses: '', expiresAt: '', firstPurchase: false, oncePerCustomer: true, active: true };
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
const toDateInput = (ts) => (ts?.seconds ? new Date(ts.seconds * 1000).toISOString().slice(0, 10) : '');

export function couponLabel(c) {
  if (c.type === 'shipping') return 'Frete grátis';
  if (c.type === 'fixed') return `${money(Number(c.value) || 0)} de desconto`;
  return `${Number(c.value) || 0}% de desconto`;
}

/** Painel → Cupons: criar, pausar e acompanhar o uso dos cupons. */
export default function AdminCoupons() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | coupon
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!isFirebaseReady) {
      setList([]);
      return undefined;
    }
    return onSnapshot(collection(db, 'coupons'), (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.id.localeCompare(b.id))), () => setList([]));
  }, []);

  if (!list) return <div className="page-loading"><span className="spinner" /></div>;

  const toggle = async (c) => {
    await updateDoc(doc(db, 'coupons', c.id), { active: c.active === false, updatedAt: serverTimestamp() });
    setMsg(c.active === false ? `Cupom ${c.id} ativado.` : `Cupom ${c.id} pausado.`);
  };
  const remove = async (c) => {
    if (!window.confirm(`Apagar o cupom ${c.id}? Quem já usou não é afetado.`)) return;
    await deleteDoc(doc(db, 'coupons', c.id));
    setMsg('Cupom apagado.');
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Cupons</h1>
        <button className="btn btn-dark" onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Novo cupom</button>
      </header>
      <p className="muted" style={{ marginTop: -12 }}>O cliente digita o código na hora de finalizar a compra. O desconto é conferido no servidor, então ninguém consegue burlar.</p>
      {msg && <p className="form-msg" role="status">{msg}</p>}

      {editing && <CouponForm initial={editing === 'new' ? EMPTY : editing} isNew={editing === 'new'} onClose={(m) => { setEditing(null); if (m) setMsg(m); }} />}

      {!list.length && !editing ? (
        <div className="panel center">
          <p className="muted">Nenhum cupom ainda.</p>
          <button className="btn btn-outline" onClick={() => setEditing({ ...EMPTY, code: 'PRIMEIRACOMPRA10', firstPurchase: true })}>Criar PRIMEIRACOMPRA10 (10% na 1ª compra)</button>
        </div>
      ) : (
        <div className="col-list">
          {list.map((c) => {
            const expired = c.expiresAt?.seconds && c.expiresAt.seconds * 1000 < Date.now();
            const soldOut = Number(c.maxUses) > 0 && (Number(c.uses) || 0) >= Number(c.maxUses);
            return (
              <div key={c.id} className={`col-row coupon-row-admin ${c.active === false || expired || soldOut ? 'is-off' : ''}`}>
                <div className="col-thumb"><Icon name="tag" /></div>
                <div className="col-info">
                  <strong className="coupon-code">{c.id}</strong>
                  <span className="muted small">
                    {couponLabel(c)}
                    {Number(c.minSubtotal) > 0 ? ` · compras a partir de ${money(Number(c.minSubtotal))}` : ''}
                    {c.firstPurchase ? ' · só 1ª compra' : c.oncePerCustomer ? ' · 1 vez por cliente' : ''}
                  </span>
                  <span className="muted small">
                    Usado {Number(c.uses) || 0}{Number(c.maxUses) > 0 ? ` de ${c.maxUses}` : ''} {Number(c.uses) === 1 ? 'vez' : 'vezes'}
                    {c.expiresAt?.seconds ? ` · vale até ${new Date(c.expiresAt.seconds * 1000).toLocaleDateString('pt-BR')}` : ''}
                    {c.active === false ? ' · pausado' : expired ? ' · expirado' : soldOut ? ' · esgotado' : ''}
                  </span>
                </div>
                <div className="col-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => toggle(c)}>{c.active === false ? 'Ativar' : 'Pausar'}</button>
                  <button className="icon-btn" onClick={() => setEditing(c)} aria-label="Editar"><Icon name="edit" size={18} /></button>
                  <button className="icon-btn" onClick={() => remove(c)} aria-label="Apagar"><Icon name="trash" size={18} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CouponForm({ initial, isNew, onClose }) {
  const [f, setF] = useState({
    ...EMPTY,
    ...initial,
    code: initial.id || initial.code || '',
    value: String(initial.value ?? EMPTY.value),
    minSubtotal: initial.minSubtotal ? String(initial.minSubtotal) : '',
    maxUses: initial.maxUses ? String(initial.maxUses) : '',
    expiresAt: initial.expiresAt?.seconds ? toDateInput(initial.expiresAt) : initial.expiresAt || '',
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const code = f.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return setErr('O código precisa ter de 3 a 30 letras ou números, sem espaço (ex.: VELAS10).');
    const value = num(f.value);
    if (f.type === 'percent' && !(value > 0 && value <= 90)) return setErr('Desconto em % precisa ser entre 1 e 90.');
    if (f.type === 'fixed' && !(value > 0)) return setErr('Informe o valor do desconto em R$.');
    if (!isFirebaseReady) return setErr('Modo demonstração: nada é salvo.');
    setSaving(true);
    try {
      const data = {
        code,
        type: f.type,
        value: f.type === 'shipping' ? 0 : value,
        minSubtotal: num(f.minSubtotal) || null,
        maxUses: Math.floor(num(f.maxUses)) || null,
        expiresAt: f.expiresAt ? Timestamp.fromDate(new Date(`${f.expiresAt}T23:59:59`)) : null,
        firstPurchase: f.firstPurchase,
        oncePerCustomer: f.oncePerCustomer,
        active: f.active,
        updatedAt: serverTimestamp(),
        ...(isNew ? { uses: 0, createdAt: serverTimestamp() } : {}),
      };
      await setDoc(doc(db, 'coupons', code), data, { merge: true });
      if (!isNew && initial.id && initial.id !== code) await deleteDoc(doc(db, 'coupons', initial.id));
      onClose(`Cupom ${code} salvo.`);
    } catch {
      setErr('Não foi possível salvar. Confira sua conexão.');
      setSaving(false);
    }
  };

  return (
    <form className="panel form col-form" onSubmit={save}>
      <div className="admin-cols">
        <div>
          <label className="field">
            <span>Código do cupom</span>
            <input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="PRIMEIRACOMPRA10" maxLength={30} autoFocus className="coupon-code" />
          </label>
          <label className="field">
            <span>Tipo de desconto</span>
            <select value={f.type} onChange={set('type')}>
              <option value="percent">% de desconto nas velas</option>
              <option value="fixed">Valor fixo em R$</option>
              <option value="shipping">Frete grátis</option>
            </select>
          </label>
          {f.type !== 'shipping' && (
            <label className="field">
              <span>{f.type === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}</span>
              <input inputMode="decimal" value={f.value} onChange={set('value')} />
            </label>
          )}
        </div>
        <div>
          <label className="field">
            <span>Compra mínima em velas (R$, opcional)</span>
            <input inputMode="decimal" value={f.minSubtotal} onChange={set('minSubtotal')} placeholder="sem mínimo" />
          </label>
          <div className="field-row">
            <label className="field grow">
              <span>Limite de usos (opcional)</span>
              <input type="number" min="0" value={f.maxUses} onChange={set('maxUses')} placeholder="sem limite" />
            </label>
            <label className="field grow">
              <span>Vale até (opcional)</span>
              <input type="date" value={f.expiresAt} onChange={set('expiresAt')} />
            </label>
          </div>
          <label className="check"><input type="checkbox" checked={f.firstPurchase} onChange={set('firstPurchase')} /> Só para a primeira compra do cliente</label>
          <label className="check"><input type="checkbox" checked={f.oncePerCustomer} onChange={set('oncePerCustomer')} /> Cada cliente usa só 1 vez</label>
          <label className="check"><input type="checkbox" checked={f.active} onChange={set('active')} /> Ativo</label>
        </div>
      </div>
      {err && <p className="error">{err}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={() => onClose()}>Cancelar</button>
        <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar cupom'}</button>
      </div>
    </form>
  );
}
