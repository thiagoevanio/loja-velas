import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../firebase';
import { useSettings } from '../../lib/data';
import { formatPhone, instagramHandle, maskDocument, STORE_DEFAULTS, validDocument } from '../../lib/store';
import { maskPhone } from '../../lib/format';

/** Painel → Dados da loja: contato e dados legais que aparecem no rodapé e nas políticas. */
export default function AdminStore() {
  const settings = useSettings();
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setF((cur) => cur || { ...STORE_DEFAULTS, ...(settings.store || {}), whatsapp: formatPhone(settings.store?.whatsapp || '') });
  }, [settings]);

  if (!f) return <div className="page-loading"><span className="spinner" /></div>;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const docOk = !f.document || validDocument(f.document);
  const ig = instagramHandle(f.instagram);
  const igBad = f.instagram.trim() && !ig;
  const waDigits = f.whatsapp.replace(/\D/g, '');
  const waBad = waDigits && (waDigits.length < 10 || waDigits.length > 11);
  const emailBad = f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim());

  const save = async (e) => {
    e.preventDefault();
    if (!docOk || igBad || waBad || emailBad) return setMsg('Confira os campos marcados em vermelho.');
    if (!isFirebaseReady) return setMsg('Modo demonstração: nada é salvo.');
    setSaving(true);
    setMsg('');
    try {
      await setDoc(doc(db, 'settings', 'site'), {
        store: {
          legalName: f.legalName.trim().slice(0, 120),
          document: maskDocument(f.document),
          address: f.address.trim().slice(0, 250),
          email: f.email.trim().toLowerCase().slice(0, 120),
          whatsapp: waDigits,
          instagram: ig,
          hours: f.hours.trim().slice(0, 120),
        },
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setMsg('Dados salvos. Já aparecem no rodapé e nas políticas do site.');
    } catch {
      setMsg('Não foi possível salvar. Confira sua conexão.');
    } finally {
      setSaving(false);
    }
  };

  const missing = [!f.legalName && 'nome', !validDocument(f.document) && 'CPF/CNPJ', !f.address && 'endereço', !f.email && 'e-mail'].filter(Boolean);

  return (
    <form className="form" onSubmit={save}>
      <header className="admin-head">
        <h1 className="h2">Dados da loja</h1>
      </header>

      {missing.length > 0 ? (
        <p className="notice">
          <strong>Falta preencher: {missing.join(', ')}.</strong> A lei do comércio eletrônico (Decreto 7.962/2013) pede que a loja mostre nome,
          CPF ou CNPJ, endereço e um contato. Isso também passa confiança para quem vai comprar.
        </p>
      ) : (
        <p className="notice notice-ok">Tudo certo: os dados obrigatórios estão preenchidos e aparecem no rodapé do site.</p>
      )}

      <div className="admin-cols">
        <fieldset>
          <legend>Dados legais</legend>
          <label className="field">
            <span>Nome completo ou razão social</span>
            <input value={f.legalName} onChange={set('legalName')} maxLength={120} placeholder="Ex.: Maria da Silva ou Aroma Suave Velas LTDA" />
          </label>
          <label className="field">
            <span>CPF ou CNPJ</span>
            <input inputMode="numeric" value={f.document} onChange={(e) => setF({ ...f, document: maskDocument(e.target.value) })} placeholder="000.000.000-00 ou 00.000.000/0000-00" />
            {!docOk && <small className="error">Número inválido. Confira os dígitos.</small>}
          </label>
          <p className="muted small" style={{ marginTop: -8 }}>
            Dica: se você tem <strong>MEI</strong>, use o CNPJ. Assim seu CPF não fica público no site.
          </p>
          <label className="field">
            <span>Endereço</span>
            <textarea rows={2} value={f.address} onChange={set('address')} maxLength={250} placeholder="Rua, número, bairro, cidade/UF, CEP" />
          </label>
          <p className="muted small" style={{ marginTop: -8 }}>Aparece no rodapé e nas políticas. Pode ser o endereço do seu MEI.</p>
        </fieldset>

        <fieldset>
          <legend>Contato e redes</legend>
          <label className="field">
            <span>E-mail de atendimento</span>
            <input type="email" value={f.email} onChange={set('email')} maxLength={120} placeholder="contato@seudominio.com.br" />
            {emailBad && <small className="error">E-mail inválido.</small>}
          </label>
          <label className="field">
            <span>WhatsApp</span>
            <input inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: maskPhone(e.target.value) })} placeholder="(11) 99999-9999" />
            {waBad && <small className="error">Digite DDD + número.</small>}
          </label>
          <label className="field">
            <span>Instagram</span>
            <input value={f.instagram} onChange={set('instagram')} placeholder="@aromasuave" />
            {igBad ? <small className="error">Digite só o @ do perfil.</small> : ig && <small className="muted">instagram.com/{ig}</small>}
          </label>
          <label className="field">
            <span>Horário de atendimento</span>
            <input value={f.hours} onChange={set('hours')} maxLength={120} />
          </label>
        </fieldset>
      </div>

      <div className="form-actions">
        <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar dados'}</button>
        {msg && <p className="form-msg" role="status">{msg}</p>}
      </div>
    </form>
  );
}
