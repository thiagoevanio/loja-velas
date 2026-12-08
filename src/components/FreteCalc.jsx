import { useState } from 'react';
import { daysLabel, quoteShipping, shippingName } from '../lib/payments';
import { maskCep, money } from '../lib/format';
import { Icon } from './Icon';

/** "Calcular frete" da página do produto. */
export default function FreteCalc({ productId, variant = null, qty = 1 }) {
  const [cep, setCep] = useState(() => {
    try {
      return localStorage.getItem('ultimo-cep') || '';
    } catch {
      return '';
    }
  });
  const [state, setState] = useState({ loading: false, options: null, msg: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (cep.replace(/\D/g, '').length !== 8) {
      setState({ loading: false, options: null, msg: 'Digite um CEP com 8 números.' });
      return;
    }
    setState({ loading: true, options: null, msg: '' });
    try {
      localStorage.setItem('ultimo-cep', cep);
    } catch {
      /* ignora */
    }
    try {
      const res = await quoteShipping(cep, [{ id: productId, variant: variant || null, qty }]);
      if (!res.active) setState({ loading: false, options: null, msg: 'O frete é calculado na finalização da compra.' });
      else if (!res.options.length) setState({ loading: false, options: null, msg: 'Ainda não entregamos neste CEP.' });
      else setState({ loading: false, options: res.options, msg: '' });
    } catch (err) {
      const shown = ['functions/unavailable', 'functions/invalid-argument', 'functions/failed-precondition'].includes(err?.code);
      setState({ loading: false, options: null, msg: shown ? err.message : 'O frete é calculado na finalização da compra.' });
    }
  };

  return (
    <div className="frete-calc">
      <form onSubmit={submit}>
        <label htmlFor="cep-calc"><Icon name="truck" size={18} /> Calcular frete e prazo</label>
        <div className="frete-row">
          <input id="cep-calc" inputMode="numeric" placeholder="00000-000" value={cep} onChange={(e) => setCep(maskCep(e.target.value))} />
          <button className="btn btn-ghost btn-sm" disabled={state.loading}>{state.loading ? 'Calculando…' : 'Calcular'}</button>
        </div>
        <a className="link-muted small" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noreferrer">Não sei meu CEP</a>
      </form>
      {state.msg && <p className="muted small">{state.msg}</p>}
      {state.options && (
        <ul className="frete-list">
          {state.options.map((o) => (
            <li key={o.id}>
              <span><strong>{shippingName(o)}</strong> · até {daysLabel(o.days)}</span>
              <span className={o.free ? 'free' : ''}>{o.free ? 'Grátis' : money(o.price)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
