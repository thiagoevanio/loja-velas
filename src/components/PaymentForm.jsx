import { useEffect, useRef, useState } from 'react';
import { loadMercadoPago, MP_PUBLIC_KEY } from '../lib/mercadopago';
import { payOrder, paymentErrorMessage } from '../lib/payments';
import { money } from '../lib/format';
import { Icon } from './Icon';

const onlyDigits = (s) => String(s || '').replace(/\D/g, '');
const maskCpf = (v) => {
  const d = onlyDigits(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
};
export function validCpf(value) {
  const c = onlyDigits(value);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

const FIELD_STYLE = { fontSize: '16px', color: '#111111', placeholderColor: '#9a9a96' };

/**
 * Formulário de pagamento do site (Pix ou cartão).
 * ensureOrder(): cria/recupera o pedido e devolve o id.
 * onResult(orderId, { status, message }): chamado depois de pagar (exceto cartão recusado).
 */
export default function PaymentForm({ total, pixDiscount = 0, pixPct = 0, onMethodChange, ensureOrder, onResult, holderName = '', shippingServiceId, couponCode = null, gift = null }) {
  const [method, setMethodState] = useState('pix');
  const setMethod = (m) => { setMethodState(m); onMethodChange?.(m); };
  const pixTotal = Math.max(0, total - pixDiscount);
  const [cpf, setCpf] = useState('');
  const [holder, setHolder] = useState(holderName.toUpperCase());
  const [brand, setBrand] = useState(null);
  const [costs, setCosts] = useState([]);
  const [installments, setInstallments] = useState(1);
  const [valid, setValid] = useState({ cardNumber: false, expirationDate: false, securityCode: false });
  const [touched, setTouched] = useState({});
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const mpRef = useRef(null);
  const fieldsRef = useRef({});
  const binRef = useRef('');
  const totalRef = useRef(total);
  totalRef.current = total;

  // ---- campos seguros do cartão ----
  useEffect(() => {
    if (method !== 'card') return undefined;
    let alive = true;
    const created = [];

    loadMercadoPago()
      .then((mp) => {
        if (!alive) return;
        mpRef.current = mp;
        const make = (type, placeholder, id) => {
          const el = mp.fields.create(type, { placeholder, style: FIELD_STYLE }).mount(id);
          created.push(el);
          el.on('validityChange', ({ errorMessages }) => {
            setValid((v) => ({ ...v, [type]: !errorMessages?.length }));
          });
          el.on('blur', () => setTouched((t) => ({ ...t, [type]: true })));
          return el;
        };
        const cardNumber = make('cardNumber', '0000 0000 0000 0000', 'mp-card-number');
        const expirationDate = make('expirationDate', 'MM/AA', 'mp-card-expiration');
        const securityCode = make('securityCode', '123', 'mp-card-cvv');
        fieldsRef.current = { cardNumber, expirationDate, securityCode };

        cardNumber.on('binChange', async ({ bin }) => {
          binRef.current = bin || '';
          if (!bin) {
            setBrand(null);
            setCosts([]);
            return;
          }
          try {
            const { results } = await mp.getPaymentMethods({ bin });
            const pm = results?.[0];
            if (!pm) {
              setBrand(null);
              return;
            }
            setBrand({ id: pm.id, name: pm.name, type: pm.payment_type_id, thumb: pm.secure_thumbnail || pm.thumbnail });
            const settings = pm.settings?.[0];
            if (settings?.security_code) securityCode.update({ settings: settings.security_code });
            if (settings?.card_number) cardNumber.update({ settings: settings.card_number });
            await refreshInstallments(mp, bin, pm.payment_type_id);
          } catch {
            /* sem rede: o cliente vê o erro ao pagar */
          }
        });
        setSdkReady(true);
      })
      .catch((e) => alive && setSdkError(e.message));

    return () => {
      alive = false;
      created.forEach((el) => {
        try {
          el.unmount();
        } catch {
          /* já desmontado */
        }
      });
      fieldsRef.current = {};
      setSdkReady(false);
      setBrand(null);
      setCosts([]);
      setValid({ cardNumber: false, expirationDate: false, securityCode: false });
      setTouched({});
    };
  }, [method]);

  async function refreshInstallments(mp, bin, paymentTypeId) {
    if (paymentTypeId !== 'credit_card') {
      setCosts([]);
      setInstallments(1);
      return;
    }
    const res = await mp.getInstallments({ amount: totalRef.current.toFixed(2), bin, paymentTypeId: 'credit_card' });
    const list = (res?.[0]?.payer_costs || []).filter((c) => c.installments <= 12);
    setCosts(list);
    setInstallments((cur) => (list.some((c) => c.installments === cur) ? cur : 1));
  }

  // Se o total mudar (ex.: frete), recalcula as parcelas.
  useEffect(() => {
    if (method === 'card' && mpRef.current && binRef.current && brand?.type === 'credit_card') {
      refreshInstallments(mpRef.current, binRef.current, 'credit_card').catch(() => {});
    }
  }, [total]); // eslint-disable-line react-hooks/exhaustive-deps

  const cpfOk = validCpf(cpf);
  const cardOk = valid.cardNumber && valid.expirationDate && valid.securityCode && holder.trim().length >= 3 && brand;
  const canPay = !busy && cpfOk && (method === 'pix' || (cardOk && sdkReady));
  const chosen = costs.find((c) => c.installments === installments);

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ cardNumber: true, expirationDate: true, securityCode: true, holder: true, cpf: true });
    if (!canPay) return;
    setBusy(true);
    setError('');
    try {
      let card;
      if (method === 'card') {
        let token;
        try {
          token = await mpRef.current.fields.createCardToken({
            cardholderName: holder.trim(),
            identificationType: 'CPF',
            identificationNumber: onlyDigits(cpf),
          });
        } catch {
          throw Object.assign(new Error('Confira os dados do cartão: número, validade e código de segurança.'), { local: true });
        }
        card = { token: token.id, paymentMethodId: brand.id, paymentType: brand.type, installments };
      }
      const orderId = await ensureOrder();
      const res = await payOrder({ orderId, method, cpf: onlyDigits(cpf), card, shippingServiceId, couponCode, gift });
      if (res.status === 'rejected') {
        setError(res.message || 'O pagamento não foi aprovado. Tente outro cartão ou pague com Pix.');
        setBusy(false);
        return;
      }
      onResult(orderId, res);
    } catch (err) {
      setError(err.local ? err.message : paymentErrorMessage(err));
      setBusy(false);
    }
  };

  const fieldClass = (name) => `sf ${touched[name] && !valid[name] ? 'sf-error' : ''}`;

  return (
    <form className="payform" onSubmit={submit} noValidate>
      <div className="pay-methods" role="radiogroup" aria-label="Forma de pagamento">
        <label className={`pay-method ${method === 'pix' ? 'on' : ''}`}>
          <input type="radio" name="method" checked={method === 'pix'} onChange={() => setMethod('pix')} />
          <span className="pay-method-icon pix" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 2.6l3.3 3.3-3.3 3.3-3.3-3.3zm-6.1 6.1l3.3 3.3-3.3 3.3-3.3-3.3zm12.2 0l3.3 3.3-3.3 3.3-3.3-3.3zM12 14.8l3.3 3.3-3.3 3.3-3.3-3.3z" /></svg>
          </span>
          <span className="pay-method-text">
            <strong>Pix</strong>
            <small>{pixPct ? <><b className="pay-off">{pixPct}% off</b> · aprovação na hora</> : 'Aprovação na hora'}</small>
          </span>
        </label>
        <label className={`pay-method ${method === 'card' ? 'on' : ''}`}>
          <input type="radio" name="method" checked={method === 'card'} onChange={() => setMethod('card')} />
          <span className="pay-method-icon" aria-hidden="true"><Icon name="card" size={22} /></span>
          <span className="pay-method-text">
            <strong>Cartão de crédito</strong>
            <small>Em até 12x</small>
          </span>
        </label>
      </div>

      {method === 'pix' ? (
        <div className="pay-panel">
          <ol className="pix-steps">
            <li>Clique em <strong>Gerar Pix</strong> para receber o QR Code e o código "copia e cola".</li>
            <li>Pague pelo app do seu banco. O código vale por 1 hora.</li>
            <li>A confirmação aparece aqui automaticamente, em poucos segundos.</li>
          </ol>
        </div>
      ) : (
        <div className="pay-panel">
          {!MP_PUBLIC_KEY && <p className="error">Pagamento com cartão indisponível: falta a chave pública do Mercado Pago.</p>}
          {sdkError && <p className="error">{sdkError}</p>}
          <div className="field">
            <span>Número do cartão</span>
            <div className="sf-wrap">
              <div id="mp-card-number" className={fieldClass('cardNumber')} />
              {brand?.thumb && <img className="sf-brand" src={brand.thumb} alt={brand.name} />}
            </div>
            {touched.cardNumber && !valid.cardNumber && <small className="field-error">Número do cartão inválido.</small>}
          </div>
          <label className="field">
            <span>Nome impresso no cartão</span>
            <input
              value={holder}
              onChange={(e) => setHolder(e.target.value.toUpperCase())}
              onBlur={() => setTouched((t) => ({ ...t, holder: true }))}
              autoComplete="cc-name"
              placeholder="COMO ESTÁ NO CARTÃO"
            />
            {touched.holder && holder.trim().length < 3 && <small className="field-error">Digite o nome como está no cartão.</small>}
          </label>
          <div className="field-row">
            <div className="field grow">
              <span>Validade</span>
              <div id="mp-card-expiration" className={fieldClass('expirationDate')} />
              {touched.expirationDate && !valid.expirationDate && <small className="field-error">Validade inválida.</small>}
            </div>
            <div className="field grow">
              <span>Código de segurança</span>
              <div id="mp-card-cvv" className={fieldClass('securityCode')} />
              {touched.securityCode && !valid.securityCode && <small className="field-error">Código inválido.</small>}
            </div>
          </div>
          {brand?.type === 'credit_card' && costs.length > 0 && (
            <label className="field">
              <span>Parcelas</span>
              <select value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
                {costs.map((c) => (
                  <option key={c.installments} value={c.installments}>
                    {c.installments}x de {money(c.installment_amount)}
                    {c.installment_rate === 0 ? ' sem juros' : ` · total ${money(c.total_amount)}`}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <label className="field">
        <span>{method === 'card' ? 'CPF do titular do cartão' : 'CPF'}</span>
        <input
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          value={cpf}
          onChange={(e) => setCpf(maskCpf(e.target.value))}
          onBlur={() => setTouched((t) => ({ ...t, cpf: true }))}
        />
        {touched.cpf && !cpfOk && <small className="field-error">CPF inválido.</small>}
      </label>

      {error && (
        <div className="pay-error" role="alert">
          <Icon name="alert" size={18} />
          <p>{error}</p>
        </div>
      )}

      <button className="btn btn-dark btn-block btn-pay" disabled={!canPay}>
        {busy ? (
          <><span className="spinner spinner-light" /> {method === 'pix' ? 'Gerando o Pix…' : 'Processando pagamento…'}</>
        ) : method === 'pix' ? (
          <>Gerar Pix · {money(pixTotal)}</>
        ) : (
          <>Pagar {chosen ? money(chosen.total_amount) : money(total)}</>
        )}
      </button>

      <p className="secure-note">
        <Icon name="lock" size={14} /> Pagamento processado pelo Mercado Pago. Os dados do cartão vão direto para o Mercado Pago; o site não vê nem guarda o número.
      </p>
    </form>
  );
}
