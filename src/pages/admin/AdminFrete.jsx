import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../firebase';
import { useProducts, useSettings } from '../../lib/data';
import { daysLabel, paymentErrorMessage, quoteShipping, shippingName } from '../../lib/payments';
import { maskCep, money } from '../../lib/format';

// Serviços do Melhor Envio que fazem sentido para uma loja pequena.
const CARRIER_CHOICES = [
  { id: 1, name: 'Correios PAC', note: 'mais barato dos Correios, posta em qualquer agência' },
  { id: 2, name: 'Correios SEDEX', note: 'mais rápido dos Correios' },
  { id: 3, name: 'Jadlog Package', note: 'costuma ser mais barato que o PAC; posta em ponto Jadlog' },
  { id: 4, name: 'Jadlog .Com', note: 'Jadlog mais rápido' },
  { id: 33, name: 'J&T Express', note: 'barato e rápido nas capitais' },
  { id: 12, name: 'LATAM Cargo éFácil', note: 'aéreo; entrega em agência LATAM' },
  { id: 31, name: 'Loggi Express', note: 'atende só algumas regiões' },
];

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')));

export default function AdminFrete() {
  const settings = useSettings();
  const { products } = useProducts({ all: true });
  const [cfg, setCfg] = useState(null);
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [test, setTest] = useState({ cep: '', loading: false, result: null, error: '' });

  useEffect(() => {
    if (!isFirebaseReady) {
      setCfg({});
      return undefined;
    }
    return onSnapshot(doc(db, 'private', 'store'), (d) => setCfg(d.data()?.shippingConfig || {}), () => setCfg({}));
  }, []);

  useEffect(() => {
    if (cfg && !f) {
      setF({
        originCep: cfg.originCep || '',
        handlingDays: cfg.handlingDays ?? 2,
        services: Array.isArray(cfg.services) && cfg.services.length ? cfg.services.map(Number) : [1, 2, 3],
        freeShippingAbove: settings.freeShippingAbove ?? '',
        shippingFee: settings.shippingFee ?? '',
      });
    }
  }, [cfg, f, settings]);

  if (!f) return <div className="page-loading"><span className="spinner" /></div>;

  const save = async (e) => {
    e.preventDefault();
    if (!isFirebaseReady) return setMsg('Modo demonstração: nada é salvo.');
    setSaving(true);
    setMsg('');
    try {
      await setDoc(doc(db, 'private', 'store'), {
        shippingConfig: {
          originCep: maskCep(f.originCep),
          handlingDays: Math.max(0, Math.floor(Number(f.handlingDays) || 0)),
          services: f.services,
          otherCarriers: false,
        },
        updatedAt: serverTimestamp(),
      }, { merge: true });
      await setDoc(doc(db, 'settings', 'site'), {
        freeShippingAbove: num(f.freeShippingAbove),
        // prazo de preparo também aparece na página "Envio e prazos"
        store: { handlingDays: Math.max(0, Math.floor(Number(f.handlingDays) || 0)) },
        shippingFee: num(f.shippingFee),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setMsg('Configuração de frete salva.');
    } catch {
      setMsg('Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const runTest = async () => {
    const sample = products.find((p) => p.active !== false) || products[0];
    if (!sample) return setTest((t) => ({ ...t, error: 'Cadastre pelo menos uma vela para testar.' }));
    setTest((t) => ({ ...t, loading: true, result: null, error: '' }));
    try {
      const res = await quoteShipping(test.cep || f.originCep, [{ id: sample.id, qty: 1 }]);
      setTest((t) => ({ ...t, loading: false, result: { ...res, sample: sample.name } }));
    } catch (err) {
      setTest((t) => ({ ...t, loading: false, error: paymentErrorMessage(err) }));
    }
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Frete</h1>
      </header>

      <div className="admin-cols">
        <form className="panel form" onSubmit={save}>
          <h3 className="h3">Envio pelos Correios (PAC e SEDEX)</h3>
          <p className="muted small">
            O valor e o prazo são calculados na hora pelo Melhor Envio, com o CEP do cliente, o peso e o tamanho da caixa de cada vela.
          </p>
          <div className="field-row">
            <label className="field grow">
              <span>CEP de onde você posta</span>
              <input inputMode="numeric" placeholder="00000-000" value={f.originCep} onChange={(e) => setF({ ...f, originCep: maskCep(e.target.value) })} />
            </label>
            <label className="field grow">
              <span>Dias para preparar o pedido</span>
              <input type="number" min="0" max="15" value={f.handlingDays} onChange={(e) => setF({ ...f, handlingDays: e.target.value })} />
            </label>
          </div>
          <p className="muted small" style={{ marginTop: -8 }}>Esses dias são somados ao prazo da transportadora que o cliente vê.</p>
          <label className="field">
            <span>Frete grátis acima de (R$)</span>
            <input inputMode="decimal" placeholder="ex.: 300,00 (deixe em branco para não ter)" value={f.freeShippingAbove ?? ''} onChange={(e) => setF({ ...f, freeShippingAbove: e.target.value })} />
          </label>
          <p className="muted small" style={{ marginTop: -8 }}>Quando valer, a opção mais barata (normalmente o PAC) fica grátis.</p>
          <fieldset className="carrier-pick">
            <legend>Opções que o cliente vê</legend>
            <p className="muted small">Marque as que você aceita postar. Se alguma não atender o CEP do cliente, ela some sozinha da lista.</p>
            {CARRIER_CHOICES.map((c) => (
              <label key={c.id} className="check">
                <input
                  type="checkbox"
                  checked={f.services.includes(c.id)}
                  onChange={(e) =>
                    setF({ ...f, services: e.target.checked ? [...f.services, c.id].sort((a, b) => a - b) : f.services.filter((x) => x !== c.id) })
                  }
                />
                <span><strong>{c.name}</strong> <span className="muted small">· {c.note}</span></span>
              </label>
            ))}
            {!f.services.length && <p className="error">Marque pelo menos uma opção.</p>}
          </fieldset>

          <details className="manual-status">
            <summary>Se o Melhor Envio estiver fora do ar</summary>
            <label className="field">
              <span>Frete fixo de reserva (R$)</span>
              <input inputMode="decimal" placeholder="em branco = frete a combinar" value={f.shippingFee ?? ''} onChange={(e) => setF({ ...f, shippingFee: e.target.value })} />
            </label>
            <p className="muted small">Usado só enquanto o Melhor Envio não estiver conectado.</p>
          </details>

          <div className="form-actions" style={{ marginTop: 16 }}>
            <button className="btn btn-dark" disabled={saving || !f.services.length}>{saving ? 'Salvando…' : 'Salvar frete'}</button>
            {msg && <p className="form-msg">{msg}</p>}
          </div>
        </form>

        <section className="panel">
          <h3 className="h3">Testar o cálculo</h3>
          <p className="muted small">Calcula o frete de uma vela para o CEP abaixo, como o cliente veria.</p>
          <div className="frete-row">
            <input inputMode="numeric" placeholder="CEP de destino (ex.: 01310-100)" value={test.cep} onChange={(e) => setTest({ ...test, cep: maskCep(e.target.value) })} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={runTest} disabled={test.loading}>{test.loading ? 'Calculando…' : 'Testar'}</button>
          </div>
          {test.error && <p className="error">{test.error}</p>}
          {test.result && !test.result.active && (
            <p className="ship-config-status"><span className="dot-off" /> Melhor Envio ainda não conectado. Preencha o CEP de origem, salve e cadastre o token.</p>
          )}
          {test.result?.active && (
            <>
              <p className="ship-config-status"><span className="dot-on" /> Funcionando · {test.result.sample}</p>
              <ul className="frete-list">
                {test.result.options.map((o) => (
                  <li key={o.id}><span>{shippingName(o)} · até {daysLabel(o.days)}</span><span>{o.free ? 'Grátis' : money(o.price)}</span></li>
                ))}
              </ul>
            </>
          )}

          <h3 className="h3" style={{ marginTop: 28 }}>Conectar o Melhor Envio</h3>
          <ol className="pix-steps">
            <li>Crie a conta grátis em melhorenvio.com.br.</li>
            <li>No painel do Melhor Envio: <strong>Integrações → Permissões de acesso → Gerar novo token</strong>. Dê um nome (ex.: Loja site) e marque pelo menos <strong>Cotação de fretes</strong>.</li>
            <li>Copie o token e dê dois cliques em <strong>configurar-melhorenvio.bat</strong> na pasta do site.</li>
          </ol>

          <h3 className="h3" style={{ marginTop: 28 }}>Gerar etiquetas pelo painel</h3>
          <ol className="pix-steps">
            <li>Gere um <strong>token novo</strong> no Melhor Envio marcando: <strong>cart-read, cart-write, shipping-calculate, shipping-checkout, shipping-generate, shipping-print, shipping-tracking e orders-read</strong>.</li>
            <li>Rode o <strong>configurar-melhorenvio.bat</strong> de novo com esse token (ele substitui o antigo).</li>
            <li>Coloque saldo na <strong>carteira do Melhor Envio</strong> (Pix ou boleto). A etiqueta é paga com esse saldo.</li>
            <li>Preencha o <strong>remetente</strong> abaixo. Depois, em <strong>Pedidos</strong>, use “Preparar etiqueta”.</li>
          </ol>
        </section>
      </div>

      <LabelSenderForm />
    </div>
  );
}

const SENDER_EMPTY = { name: '', phone: '', email: '', document: '', cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' };

/** Remetente da etiqueta (fica em private/store, que só o dono lê). */
function LabelSenderForm() {
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isFirebaseReady) {
      setS(SENDER_EMPTY);
      return undefined;
    }
    return onSnapshot(doc(db, 'private', 'store'), (d) => setS((cur) => cur || { ...SENDER_EMPTY, ...(d.data()?.labelSender || {}) }), () => setS(SENDER_EMPTY));
  }, []);
  if (!s) return null;

  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  const fillCep = async (cep) => {
    const d = cep.replace(/\D/g, '');
    if (d.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json());
      if (!r.erro) setS((cur) => ({ ...cur, street: cur.street || r.logradouro, district: cur.district || r.bairro, city: r.localidade, state: r.uf }));
    } catch {
      /* preenche à mão */
    }
  };
  const save = async (e) => {
    e.preventDefault();
    if (!isFirebaseReady) return setMsg('Modo demonstração: nada é salvo.');
    setBusy(true);
    try {
      const clean = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, String(v || '').trim().slice(0, 120)]));
      await setDoc(doc(db, 'private', 'store'), { labelSender: clean, updatedAt: serverTimestamp() }, { merge: true });
      setMsg('Remetente salvo.');
    } catch {
      setMsg('Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panel form" style={{ marginTop: 16 }} onSubmit={save}>
      <h3 className="h3">Remetente da etiqueta</h3>
      <p className="muted small">Quem envia o pacote. Aparece na etiqueta e na declaração de conteúdo. Fica guardado só para você.</p>
      <div className="field-row">
        <label className="field grow"><span>Nome ou razão social</span><input value={s.name} onChange={set('name')} /></label>
        <label className="field grow"><span>CPF ou CNPJ</span><input inputMode="numeric" value={s.document} onChange={set('document')} /></label>
      </div>
      <div className="field-row">
        <label className="field grow"><span>Telefone</span><input inputMode="tel" value={s.phone} onChange={set('phone')} /></label>
        <label className="field grow"><span>E-mail</span><input type="email" value={s.email} onChange={set('email')} /></label>
      </div>
      <div className="field-row">
        <label className="field"><span>CEP</span><input inputMode="numeric" value={s.cep} onChange={(e) => { const v = maskCep(e.target.value); setS({ ...s, cep: v }); fillCep(v); }} /></label>
        <label className="field grow"><span>Rua</span><input value={s.street} onChange={set('street')} /></label>
        <label className="field small-field"><span>Número</span><input value={s.number} onChange={set('number')} /></label>
      </div>
      <div className="field-row">
        <label className="field grow"><span>Complemento</span><input value={s.complement} onChange={set('complement')} /></label>
        <label className="field grow"><span>Bairro</span><input value={s.district} onChange={set('district')} /></label>
        <label className="field grow"><span>Cidade</span><input value={s.city} onChange={set('city')} /></label>
        <label className="field small-field"><span>UF</span><input maxLength={2} value={s.state} onChange={(e) => setS({ ...s, state: e.target.value.toUpperCase() })} /></label>
      </div>
      <div className="form-actions">
        <button className="btn btn-dark" disabled={busy}>{busy ? 'Salvando…' : 'Salvar remetente'}</button>
        {msg && <p className="form-msg">{msg}</p>}
      </div>
    </form>
  );
}
