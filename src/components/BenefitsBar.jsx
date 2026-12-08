import { useSettings } from '../lib/data';
import { money } from '../lib/format';
import { pixPercent } from '../lib/pricing';
import { Icon } from './Icon';

/**
 * Faixa de vantagens (parcelas sem juros, desconto no Pix, frete, compra segura).
 * Tudo vem do painel → Início e promoções / Frete. variant: 'band' (página inicial) | 'pills' (página da vela)
 */
export function useBenefits() {
  const settings = useSettings();
  const n = Math.floor(Number(settings.showInstallments) || 0);
  const pix = pixPercent(settings);
  const freeAbove = Number(settings.freeShippingAbove);
  const list = [];
  if (n >= 2) list.push({ icon: 'card', title: `Até ${n}x sem juros`, text: 'no cartão de crédito' });
  if (pix > 0) list.push({ icon: 'pix', title: `${String(pix).replace('.', ',')}% off no Pix`, text: 'aprovação na hora' });
  list.push(
    Number.isFinite(freeAbove) && freeAbove > 0
      ? { icon: 'truck', title: 'Frete grátis', text: `acima de ${money(freeAbove)}` }
      : { icon: 'truck', title: 'Todo o Brasil', text: 'envio com rastreio' },
  );
  list.push({ icon: 'shield', title: 'Compra segura', text: 'pagamento pelo Mercado Pago' });
  return list;
}

export default function BenefitsBar({ variant = 'band' }) {
  const list = useBenefits();
  if (variant === 'pills') {
    return (
      <ul className="benefit-pills">
        {list.slice(0, 3).map((b) => (
          <li key={b.title}><Icon name={b.icon} size={18} /> <strong>{b.title}</strong> <span>{b.text}</span></li>
        ))}
      </ul>
    );
  }
  return (
    <section className="container benefits-wrap" aria-label="Vantagens">
      <div className="benefits">
      {list.map((b) => (
        <div key={b.title} className="benefit">
          <span className="benefit-icon"><Icon name={b.icon} size={22} /></span>
          <div>
            <strong>{b.title}</strong>
            <span>{b.text}</span>
          </div>
        </div>
      ))}
      </div>
    </section>
  );
}
