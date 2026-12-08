import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { maskCep, maskPhone, onlyDigits } from '../lib/format';

const UF = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

export default function Profile() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const welcome = location.state?.welcome;
  const from = location.state?.from;

  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [cepLoading, setCepLoading] = useState(false);

  useEffect(() => {
    if (profile && !form) {
      const a = profile.address || {};
      setForm({
        name: profile.name || '',
        phone: profile.phone || '',
        cep: a.cep || '',
        street: a.street || '',
        number: a.number || '',
        complement: a.complement || '',
        neighborhood: a.neighborhood || '',
        city: a.city || '',
        state: a.state || '',
      });
    }
  }, [profile, form]);

  if (!form) return <div className="page-loading"><span className="spinner" /></div>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Preenche o endereço automaticamente pelo CEP (ViaCEP)
  const lookupCep = async (value) => {
    const cep = onlyDigits(value);
    if (cep.length !== 8) return;
    setCepLoading(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (!d.erro) {
        setForm((f) => ({
          ...f,
          street: d.logradouro || f.street,
          neighborhood: d.bairro || f.neighborhood,
          city: d.localidade || f.city,
          state: d.uf || f.state,
        }));
      }
    } catch {
      /* sem internet ou CEP inválido — o cliente preenche manualmente */
    } finally {
      setCepLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: form.name.trim(),
        phone: form.phone,
        address: {
          cep: form.cep,
          street: form.street.trim(),
          number: form.number.trim(),
          complement: form.complement.trim(),
          neighborhood: form.neighborhood.trim(),
          city: form.city.trim(),
          state: form.state,
        },
        updatedAt: serverTimestamp(),
      });
      if (from && from !== '/perfil') navigate(from, { replace: true });
      else setMsg('Dados salvos com sucesso.');
    } catch {
      setMsg('Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container page narrow-page">
      <header className="page-head">
        <p className="eyebrow">Minha conta</p>
        <h1 className="h1">{welcome ? 'Complete seu cadastro' : 'Meus dados'}</h1>
        <p className="lead">
          {welcome ? 'Só mais um passo: precisamos do seu nome e endereço para entregar suas velas.' : 'Mantenha seu endereço de entrega atualizado.'}
        </p>
      </header>

      <form className="form" onSubmit={submit}>
        <fieldset>
          <legend>Contato</legend>
          <div className="field-row">
            <label className="field grow">
              <span>Nome completo</span>
              <input required value={form.name} onChange={set('name')} autoComplete="name" />
            </label>
            <label className="field">
              <span>Celular / WhatsApp</span>
              <input required value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: maskPhone(e.target.value) }))} inputMode="tel" placeholder="(11) 99999-9999" autoComplete="tel" />
            </label>
          </div>
          <label className="field">
            <span>E-mail</span>
            <input value={user.email} disabled />
          </label>
        </fieldset>

        <fieldset>
          <legend>Endereço de entrega</legend>
          <div className="field-row">
            <label className="field">
              <span>CEP {cepLoading && <em className="muted">buscando…</em>}</span>
              <input
                required
                value={form.cep}
                inputMode="numeric"
                placeholder="00000-000"
                autoComplete="postal-code"
                onChange={(e) => {
                  const v = maskCep(e.target.value);
                  setForm((f) => ({ ...f, cep: v }));
                  lookupCep(v);
                }}
              />
            </label>
            <label className="field grow">
              <span>Rua / Avenida</span>
              <input required value={form.street} onChange={set('street')} autoComplete="address-line1" />
            </label>
          </div>
          <div className="field-row">
            <label className="field small-field">
              <span>Número</span>
              <input required value={form.number} onChange={set('number')} />
            </label>
            <label className="field grow">
              <span>Complemento <em className="muted">(opcional)</em></span>
              <input value={form.complement} onChange={set('complement')} placeholder="Apto, bloco…" autoComplete="address-line2" />
            </label>
          </div>
          <div className="field-row">
            <label className="field grow">
              <span>Bairro</span>
              <input required value={form.neighborhood} onChange={set('neighborhood')} />
            </label>
            <label className="field grow">
              <span>Cidade</span>
              <input required value={form.city} onChange={set('city')} autoComplete="address-level2" />
            </label>
            <label className="field small-field">
              <span>UF</span>
              <select required value={form.state} onChange={set('state')}>
                <option value="" />
                {UF.map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
          </div>
        </fieldset>

        <div className="form-actions">
          <button className="btn btn-dark" disabled={saving}>
            {saving ? 'Salvando…' : welcome ? 'Salvar e continuar' : 'Salvar dados'}
          </button>
          {msg && <p className="form-msg">{msg}</p>}
        </div>
      </form>
    </div>
  );
}
