import { money } from '../lib/format';
import { installmentsFor, pixPercent, pixPrice, priceInfo } from '../lib/pricing';

/**
 * Preço da vela como nas grandes lojas:
 * R$ 119,00 (riscado) · R$ 99,00 · R$ 94,05 no Pix · ou 3x de R$ 33,00 sem juros
 */
export default function PriceBlock({ product, settings, qty = 1, size = 'sm' }) {
  const { price, old } = priceInfo(product);
  const vs = Array.isArray(product.variants) ? product.variants : [];
  const fromPrice = vs.length > 1 && new Set(vs.map((v) => Number(v.price))).size > 1;
  const pct = pixPercent(settings);
  const parcels = installmentsFor(price * qty, settings);

  return (
    <div className={`price-block price-block-${size}`}>
      {old && <s className="price-old">{money(old * qty)}</s>}
      <strong className="price-now">{fromPrice && <small className="price-from">a partir de </small>}{money(price * qty)}</strong>
      {pct > 0 && (
        <span className="price-pix">
          <b>{money(pixPrice(price, pct) * qty)}</b> no Pix <span className="muted">({pct}% off)</span>
        </span>
      )}
      {parcels && (
        <span className="price-parcels">ou {parcels.n}x de {money(parcels.value)} sem juros</span>
      )}
    </div>
  );
}
