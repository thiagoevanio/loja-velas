import { useEffect, useState } from 'react';
import { daysLabel, quoteShipping, shippingName } from '../lib/payments';
import { money } from '../lib/format';

/**
 * Opções de frete calculadas pelo CEP (PAC, SEDEX...).
 * onChange(option | null) recebe a opção escolhida.
 * onStatus({ active, loading, error }) avisa o pai (para liberar o pagamento).
 */
export default function ShippingOptions({ cep, items, value, onChange, onStatus }) {
  const [state, setState] = useState({ loading: true, active: false, options: [], error: '' });
  const key = JSON.stringify([cep, items.map((i) => [i.id, i.variant, i.qty])]);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    quoteShipping(cep, items)
      .then((res) => {
        if (!alive) return;
        setState({ loading: false, active: res.active, options: res.options || [], error: res.active && !res.options?.length ? 'Nenhuma opção de entrega para este CEP.' : '' });
        if (res.active && res.options?.length) {
          const keep = res.options.find((o) => String(o.id) === String(value?.id));
          onChange(keep || res.options[0]);
        } else {
          onChange(null);
        }
      })
      .catch((e) => {
        if (!alive) return;
        // Erro do cálculo (Melhor Envio fora, CEP inválido): mostra a mensagem.
        // Outros erros (ex.: frete por CEP ainda não instalado): usa o frete simples.
        const shown = ['functions/unavailable', 'functions/invalid-argument', 'functions/failed-precondition'].includes(e?.code);
        setState({ loading: false, active: shown, options: [], error: shown ? e.message : '' });
        onChange(null);
      });
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onStatus?.({ active: state.active, loading: state.loading, error: state.error });
  }, [state.active, state.loading, state.error]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.loading) {
    return (
      <div className="ship-options" aria-busy="true">
        <div className="ship-skeleton" />
        <div className="ship-skeleton" />
      </div>
    );
  }
  if (!state.active) return null;
  if (state.error) return <p className="ship-error">{state.error}</p>;

  return (
    <div className="ship-options" role="radiogroup" aria-label="Opções de entrega">
      {state.options.map((o) => (
        <label key={o.id} className={`ship-option ${String(value?.id) === String(o.id) ? 'on' : ''}`}>
          <input type="radio" name="frete" checked={String(value?.id) === String(o.id)} onChange={() => onChange(o)} />
          <span className="ship-radio" aria-hidden="true" />
          <span className="ship-text">
            <strong>{shippingName(o)}</strong>
            <small>Chega em até {daysLabel(o.days)}</small>
          </span>
          <span className={`ship-price ${o.free ? 'free' : ''}`}>{o.free ? 'Grátis' : money(o.price)}</span>
        </label>
      ))}
    </div>
  );
}
