import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

// Conversa com as funções do servidor (functions/index.js).

/**
 * Paga um pedido. method = 'pix' | 'card'.
 * card = { token, paymentMethodId, paymentType, installments }
 * Retorna { status, message? } — status: approved | pending | in_process | rejected ...
 */
export async function payOrder({ orderId, method, cpf, card, shippingServiceId, couponCode, gift }) {
  const res = await httpsCallable(functions, 'payOrder', { timeout: 70000 })({ orderId, method, cpf, card, shippingServiceId, couponCode: couponCode || null, gift: gift || null });
  return res.data;
}

/**
 * Calcula o frete pelo CEP (Melhor Envio).
 * items = [{ id, qty }]. Retorna { active, options: [{ id, name, company, logo, price, days, free }] }.
 * active = false quando o frete por CEP ainda não foi configurado no painel.
 */
export async function quoteShipping(cep, items) {
  const res = await httpsCallable(functions, 'quoteShipping', { timeout: 20000 })({
    cep: String(cep || '').replace(/\D/g, ''),
    items: items.map((i) => ({ id: i.id, variant: i.variant || null, qty: i.qty })),
  });
  return res.data;
}

/** "PAC", "SEDEX", "Jadlog .Package"... com o nome da transportadora quando não for Correios. */
export const shippingName = (o) => {
  const name = String(o.name || '').replace(/^\./, '');
  if (o.company === 'JeT') return 'J&T Express';
  return o.company && o.company !== 'Correios' ? `${o.company} ${name}` : name;
};
export const daysLabel = (d) => (d ? `${d} ${d === 1 ? 'dia útil' : 'dias úteis'}` : '');

/** Confere no Mercado Pago a situação do pagamento e atualiza o pedido. */
export async function syncPayment(orderId) {
  const res = await httpsCallable(functions, 'syncPayment')({ orderId });
  return res.data.status;
}

/** Reembolso feito pelo dono. amount = null devolve tudo o que ainda não foi devolvido. */
export async function refundPayment({ orderId, amount = null, reason = '', restock = false }) {
  const res = await httpsCallable(functions, 'refundPayment')({ orderId, amount, reason, restock });
  return res.data;
}

/** Mensagem amigável para erros das funções. */
export function paymentErrorMessage(e) {
  if (['functions/failed-precondition', 'functions/not-found', 'functions/invalid-argument', 'functions/permission-denied', 'functions/aborted'].includes(e?.code)) return e.message;
  if (e?.code === 'functions/unavailable' && e.message) return e.message;
  if (e?.code === 'functions/unauthenticated') return 'Entre na sua conta para pagar.';
  if (e?.code === 'functions/deadline-exceeded') return 'O pagamento demorou para responder. Confira em "Meus pedidos" antes de tentar de novo.';
  return 'Não foi possível processar o pagamento agora. Tente de novo em instantes.';
}

/**
 * Frete simples (mesma regra do servidor): valor fixo configurado no painel,
 * grátis acima de um valor. null = "a combinar" (frete não configurado).
 */
export function shippingFor(subtotal, settings) {
  const raw = settings?.shippingFee;
  if (raw === null || raw === undefined || raw === '') return null;
  const fee = Number(raw);
  if (!Number.isFinite(fee)) return null;
  const freeAbove = Number(settings?.freeShippingAbove);
  if (Number.isFinite(freeAbove) && freeAbove > 0 && subtotal >= freeAbove) return 0;
  return Math.max(0, Math.round(fee * 100) / 100);
}

const BRANDS = { master: 'Mastercard', visa: 'Visa', elo: 'Elo', amex: 'American Express', hipercard: 'Hipercard', debelo: 'Elo', debmaster: 'Mastercard', debvisa: 'Visa' };

/** Forma de pagamento em português (ex.: "Mastercard em 3x", "Pix"). */
export function paymentMethodLabel(p) {
  if (!p) return '';
  if (p.method === 'pix' || p.brand === 'pix') return 'Pix';
  const brand = BRANDS[p.brand] || (p.brand ? p.brand.charAt(0).toUpperCase() + p.brand.slice(1) : 'Cartão');
  if (p.type === 'debit_card') return `${brand} débito`;
  if (p.type === 'prepaid_card') return `${brand} pré-pago`;
  if (p.type === 'credit_card') return `${brand} ${p.installments > 1 ? `em ${p.installments}x` : 'à vista'}`;
  return p.method === 'card' ? 'Cartão' : '';
}

const STATUS = {
  created: 'Aguardando pagamento',
  pending: 'Aguardando pagamento',
  in_process: 'Pagamento em análise',
  approved: 'Pago',
  rejected: 'Pagamento recusado',
  cancelled: 'Pagamento cancelado',
  expired: 'Pix expirado',
  refunded: 'Reembolsado',
  partially_refunded: 'Reembolso parcial',
  charged_back: 'Contestado no cartão',
};

/** Situação + forma de pagamento (ex.: "Pago · Visa em 3x"). */
export function paymentLabel(payment) {
  if (!payment?.status) return '';
  const st = STATUS[payment.status] || payment.status;
  const how = paymentMethodLabel(payment);
  return how ? `${st} · ${how}` : st;
}

/** Confere um cupom para os itens da sacola. Retorna { code, type, value, discount, freeShipping }. */
export async function checkCoupon(code, items) {
  const res = await httpsCallable(functions, 'checkCoupon')({
    code,
    items: items.map((i) => ({ id: i.id, variant: i.variant || null, qty: i.qty })),
  });
  return res.data;
}

/** Etiqueta do Melhor Envio (painel). action = cart | buy | print | track | cancel */
export async function meLabel(action, orderId) {
  const res = await httpsCallable(functions, 'meLabel', { timeout: 65000 })({ action, orderId });
  return res.data;
}
