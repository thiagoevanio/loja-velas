// Regras de preço que aparecem na loja (o servidor refaz as mesmas contas na hora de cobrar).

export const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Preço da vela com promoção.
 * price = preço que o cliente paga; compareAtPrice = preço antigo (aparece riscado).
 * Retorna { price, old, off } — old = null quando não há promoção; off = % de desconto.
 */
export function priceInfo(p) {
  const price = Number(p?.price) || 0;
  const old = Number(p?.compareAtPrice) || 0;
  const off = old > price && price > 0 ? Math.round((1 - price / old) * 100) : 0;
  return { price, old: off > 0 ? old : null, off };
}

/** % de desconto no Pix configurado no painel (0 a 30). */
export function pixPercent(settings) {
  const pct = Number(settings?.pixDiscount);
  return Number.isFinite(pct) && pct > 0 ? Math.min(30, pct) : 0;
}

/** Preço de uma vela pagando no Pix. */
export const pixPrice = (price, pct) => (pct ? round2(price * (1 - pct / 100)) : price);

/** Quanto o cliente economiza no Pix com esses itens (mesma conta do servidor). */
export function pixDiscountFor(items, pct) {
  if (!pct) return 0;
  const full = items.reduce((s, i) => s + i.price * i.qty, 0);
  const withPix = items.reduce((s, i) => s + pixPrice(i.price, pct) * i.qty, 0);
  return round2(full - withPix);
}

/** Quantas parcelas mostrar na vitrine ("ou 3x de R$ 39,97"). */
export function installmentsFor(price, settings) {
  const max = Math.floor(Number(settings?.showInstallments) || 0);
  if (max < 2) return null;
  const minParcel = 20; // parcela mínima exibida
  const n = Math.max(1, Math.min(max, Math.floor(price / minParcel)));
  return n >= 2 ? { n, value: round2(price / n) } : null;
}
