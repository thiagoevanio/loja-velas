// =====================================================================
// Pagamentos com Mercado Pago — Checkout Transparente (API de Orders).
// O cliente paga na página do próprio site, com cartão ou Pix.
// Roda nos servidores do Firebase, nunca no navegador: o Access Token
// fica secreto e os valores são sempre recalculados aqui.
//
// Fluxo:
//  1. O site registra o pedido (orders/{id}).
//  2. Cartão: o navegador envia o número do cartão direto ao Mercado Pago
//     (campos seguros) e recebe um "token". O site manda só o token para
//     payOrder, que cobra e já responde aprovado/recusado.
//     Pix: payOrder cria a cobrança e devolve o QR Code.
//  3. mpWebhook: o Mercado Pago avisa quando o Pix é pago (ou quando algo
//     muda); conferimos a assinatura, buscamos a order na API oficial e
//     atualizamos o pedido.
//  4. syncPayment: o site pode pedir uma conferência a qualquer momento.
//  5. refundPayment: reembolso total ou parcial, só para o dono.
// =====================================================================
import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { logger, setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { InvalidWebhookSignatureError, MercadoPagoConfig, Order, SignatureFailureReason, WebhookSignatureValidator } from 'mercadopago';

initializeApp();
const db = getFirestore();

setGlobalOptions({ region: 'southamerica-east1', maxInstances: 10 });

const MP_ACCESS_TOKEN = defineSecret('MP_ACCESS_TOKEN');
const MP_WEBHOOK_SECRET = defineSecret('MP_WEBHOOK_SECRET');
const ME_TOKEN = defineSecret('ME_TOKEN'); // token do Melhor Envio (frete)

// Mesmo(s) e-mail(s) de administrador de firestore.rules e storage.rules.
const ADMIN_EMAILS = ['thiagoevanio12@gmail.com'];
// IDs de usuário (UID do Firebase Auth) que também são administradores.
const ADMIN_UIDS = ['S83R6xfPfEe3GpG3sliqUBBMyKl2'];
const isAdmin = (auth) =>
  Boolean(auth?.uid && ADMIN_UIDS.includes(auth.uid)) ||
  Boolean(auth?.token?.email_verified && ADMIN_EMAILS.includes(String(auth.token.email || '').toLowerCase()));

const STATEMENT_DESCRIPTOR = 'AROMA SUAVE'; // aparece na fatura do cartão
const MAX_INSTALLMENTS = 12;
const PIX_EXPIRATION = 'PT1H'; // o QR Code do Pix vale 1 hora

const mp = () => new MercadoPagoConfig({ accessToken: MP_ACCESS_TOKEN.value().trim(), options: { timeout: 20000 } });
const round2 = (n) => Math.round(n * 100) / 100;
const money = (n) => round2(n).toFixed(2);
const digits = (s) => String(s || '').replace(/\D/g, '');

function validCPF(value) {
  const c = digits(value);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

// Mensagens em português para recusas de cartão (status_detail do Mercado Pago).
const DECLINE = {
  bad_filled_card_data: 'Algum dado do cartão está incorreto. Confira número, validade e código de segurança.',
  invalid_card_token: 'Não conseguimos validar o cartão. Digite os dados de novo.',
  high_risk: 'O pagamento foi recusado pela análise de segurança. Tente outro cartão ou pague com Pix.',
  rejected_by_issuer: 'O banco do cartão recusou o pagamento. Tente outro cartão ou pague com Pix.',
  required_call_for_authorize: 'O banco pediu autorização. Ligue para o banco do cartão para liberar e tente de novo.',
  max_attempts_exceeded: 'Muitas tentativas com este cartão. Tente outro cartão ou pague com Pix.',
  card_disabled: 'Este cartão está bloqueado. Ligue para o banco ou use outro cartão.',
  insufficient_amount: 'Limite insuficiente. Tente outro cartão, menos parcelas ou Pix.',
  card_insufficient_amount: 'Limite insuficiente. Tente outro cartão, menos parcelas ou Pix.',
  amount_limit_exceeded: 'O valor passou do limite permitido para este cartão. Tente outro cartão ou Pix.',
  invalid_installments: 'Este cartão não aceita esse número de parcelas. Escolha outra opção.',
  processing_error: 'Houve um erro no processamento. Tente de novo em instantes.',
  '3ds_challenge_expired': 'A verificação do banco expirou. Tente de novo.',
};
const declineMessage = (detail) => DECLINE[detail] || 'O pagamento não foi aprovado. Confira os dados ou tente outro cartão ou Pix.';

// ---------------------------------------------------------------------
// Recalcula o pedido com os preços e o estoque do banco (nunca do navegador).
// ---------------------------------------------------------------------
// IDs do Firestore: só letras, números, _ e - (impede caminhos como "a/b" ou "..").
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const safeId = (v, what = 'Pedido') => {
  const id = String(v || '');
  if (!SAFE_ID.test(id)) throw new HttpsError('invalid-argument', `${what} inválido.`);
  return id;
};

async function loadItems(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw new HttpsError('failed-precondition', 'O pedido está vazio.');
  if (rawItems.length > 30) throw new HttpsError('invalid-argument', 'Pedido com itens demais.');
  // Junta linhas repetidas da mesma vela e tamanho (senão daria para passar do estoque).
  const merged = new Map();
  for (const i of rawItems) {
    const id = safeId(i?.id, 'Produto');
    const variant = i?.variant ? safeId(i.variant, 'Tamanho') : '';
    const qty = Math.min(999, Math.max(1, Math.floor(Number(i?.qty) || 1)));
    const key = `${id}|${variant}`;
    const cur = merged.get(key);
    merged.set(key, { ...i, id, variant, qty: (cur?.qty || 0) + qty });
  }
  const items = [...merged.values()];
  const snaps = await db.getAll(...items.map((i) => db.doc(`products/${i.id}`)));
  return items.map((item, idx) => {
    const p = snaps[idx];
    const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
    if (!p.exists || p.data().active === false) throw new HttpsError('failed-precondition', `"${item.name || 'Produto'}" não está mais disponível.`);
    const prod = p.data();
    const variants = Array.isArray(prod.variants) ? prod.variants : [];
    let v = null;
    if (variants.length) {
      v = variants.find((x) => x.id === item.variant) || null;
      if (!v) throw new HttpsError('failed-precondition', `Escolha o tamanho de "${prod.name}" de novo.`);
    }
    const stock = Number(v ? v.stock : prod.stock) || 0;
    const fullName = v ? `${prod.name} — ${v.label}` : prod.name;
    if (stock < qty) throw new HttpsError('failed-precondition', `"${fullName}" tem só ${stock} em estoque.`);
    const pack = packageOf(prod);
    return {
      id: p.id,
      variant: v ? v.id : null,
      variantLabel: v ? String(v.label || '') : '',
      name: fullName,
      price: round2(Number(v ? v.price : prod.price) || 0),
      qty,
      image: prod.images?.[0]?.url || '',
      pack: v && Number(v.weight) > 0 ? { ...pack, weight: Number(v.weight) } : pack,
    };
  });
}

/** Linhas do pedido agrupadas por vela: { productId: [{ variant, qty }] } */
function linesByProduct(items) {
  const map = new Map();
  for (const i of items || []) {
    const id = String(i.id);
    if (!SAFE_ID.test(id)) continue;
    map.set(id, [...(map.get(id) || []), { variant: i.variant || null, qty: Number(i.qty) || 0 }]);
  }
  return map;
}

/** Novo estoque de uma vela (sign = -1 baixa, +1 devolve). Atualiza os tamanhos e o total. */
function stockPatch(prod, lines, sign) {
  const variants = Array.isArray(prod.variants) ? prod.variants : [];
  if (!variants.length) {
    const qty = lines.reduce((s, l) => s + l.qty, 0);
    return { stock: Math.max(0, (Number(prod.stock) || 0) + sign * qty) };
  }
  const next = variants.map((v) => {
    const qty = lines.filter((l) => l.variant === v.id).reduce((s, l) => s + l.qty, 0);
    return qty ? { ...v, stock: Math.max(0, (Number(v.stock) || 0) + sign * qty) } : v;
  });
  return { variants: next, stock: next.reduce((s, v) => s + (Number(v.stock) || 0), 0) };
}

/** Lê as velas do pedido dentro da transação e devolve as escritas de estoque. */
async function stockWritesFor(tx, items, sign) {
  const groups = linesByProduct(items);
  if (!groups.size) return [];
  const ids = [...groups.keys()];
  const snaps = await tx.getAll(...ids.map((id) => db.doc(`products/${id}`)));
  return snaps.filter((s) => s.exists).map((s) => ({ ref: s.ref, patch: stockPatch(s.data(), groups.get(s.id), sign) }));
}

// ---------------------------------------------------------------------
// Cupons de desconto (coupons/{CODIGO}, só o admin lê e grava pelo painel)
// ---------------------------------------------------------------------
const BOUGHT = ['pago', 'em_preparo', 'enviado', 'entregue'];
const couponCode = (v) => String(v || '').trim().toUpperCase().replace(/\s+/g, '');

async function loadCoupon(raw, uid, subtotal) {
  const code = couponCode(raw);
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new HttpsError('invalid-argument', 'Cupom inválido.');
  const snap = await db.doc(`coupons/${code}`).get();
  const c = snap.data();
  if (!snap.exists || c.active === false) throw new HttpsError('failed-precondition', 'Cupom inválido ou encerrado.');
  const now = Date.now();
  if (c.startsAt?.toMillis && c.startsAt.toMillis() > now) throw new HttpsError('failed-precondition', 'Este cupom ainda não começou a valer.');
  if (c.expiresAt?.toMillis && c.expiresAt.toMillis() < now) throw new HttpsError('failed-precondition', 'Este cupom expirou.');
  if (Number(c.maxUses) > 0 && (Number(c.uses) || 0) >= Number(c.maxUses)) throw new HttpsError('failed-precondition', 'Este cupom esgotou.');
  const min = Number(c.minSubtotal) || 0;
  if (min > 0 && subtotal < min) throw new HttpsError('failed-precondition', `Este cupom vale para compras a partir de R$ ${min.toFixed(2).replace('.', ',')} em velas.`);
  if (c.firstPurchase || c.oncePerCustomer) {
    const orders = await db.collection('orders').where('uid', '==', uid).get();
    const paid = orders.docs.map((d) => d.data()).filter((o) => BOUGHT.includes(o.status));
    if (c.firstPurchase && paid.length) throw new HttpsError('failed-precondition', 'Este cupom é só para a primeira compra.');
    if (c.oncePerCustomer && paid.some((o) => o.coupon?.code === code)) throw new HttpsError('failed-precondition', 'Você já usou este cupom.');
  }
  const type = c.type === 'fixed' ? 'fixed' : c.type === 'shipping' ? 'shipping' : 'percent';
  const value = Math.max(0, Number(c.value) || 0);
  // Percentual equivalente para dividir o desconto entre as velas.
  const pct = type === 'percent' ? Math.min(90, value) : type === 'fixed' ? Math.min(90, subtotal > 0 ? (value / subtotal) * 100 : 0) : 0;
  return { code, type, value, pct, freeShipping: type === 'shipping' || c.freeShipping === true };
}

/** Presente: embalagem (com preço do painel) e cartão com mensagem (grátis). */
function giftOf(raw, site) {
  const cfg = site.gift || {};
  const wrap = raw?.wrap === true && cfg.enabled === true;
  const message = cleanText(raw?.message, 300);
  if (!wrap && !message) return null;
  return { wrap, message, price: wrap ? round2(Math.max(0, Number(cfg.price) || 0)) : 0 };
}

/** Confere um cupom antes de pagar (mostra o desconto no carrinho). */
export const checkCoupon = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta para usar cupom.');
  const raw = Array.isArray(request.data?.items) ? request.data.items.slice(0, 30) : [];
  const loaded = await loadItems(raw.map((i) => ({ id: String(i?.id || ''), variant: i?.variant || '', qty: i?.qty })));
  const subtotal = round2(loaded.reduce((s, i) => s + i.price * i.qty, 0));
  const c = await loadCoupon(request.data?.code, request.auth.uid, subtotal);
  const after = round2(loaded.reduce((s, i) => s + round2(i.price * (1 - c.pct / 100)) * i.qty, 0));
  return { code: c.code, type: c.type, value: c.value, discount: round2(subtotal - after), freeShipping: c.freeShipping };
});

/** Desconto do Pix configurado no painel (0 a 30%). */
const pixDiscountOf = (site) => {
  const pct = Number(site?.pixDiscount);
  return Number.isFinite(pct) && pct > 0 ? Math.min(30, pct) : 0;
};

async function priceOrder(order, serviceId, method, extras = {}) {
  const loaded = await loadItems(order.items);
  const ship = await shippingSetup();
  const fullSubtotal = round2(loaded.reduce((s, i) => s + i.price * i.qty, 0));

  // Cupom (opcional) e desconto do Pix entram no preço de cada vela (o frete não tem desconto).
  const coupon = extras.couponCode ? await loadCoupon(extras.couponCode, order.uid, fullSubtotal) : null;
  const pixPct = method === 'pix' ? pixDiscountOf(ship.site) : 0;
  let afterCoupon = 0;
  const checked = loaded.map(({ pack, ...rest }) => {
    const c1 = coupon?.pct ? round2(rest.price * (1 - coupon.pct / 100)) : rest.price;
    afterCoupon += c1 * rest.qty;
    const c2 = pixPct ? round2(c1 * (1 - pixPct / 100)) : c1;
    return c2 !== rest.price ? { ...rest, listPrice: rest.price, price: c2 } : rest;
  });
  const subtotal = round2(checked.reduce((s, i) => s + i.price * i.qty, 0));
  const couponDiscount = round2(fullSubtotal - afterCoupon);
  const discount = round2(fullSubtotal - subtotal);

  let shipping;
  let shippingService = null;
  if (ship.active) {
    const options = await quote(ship, digits(order.address?.cep), loaded, fullSubtotal);
    const chosen = options.find((o) => String(o.id) === String(serviceId));
    if (!chosen) throw new HttpsError('failed-precondition', 'Escolha uma opção de frete para continuar.');
    shipping = coupon?.freeShipping ? 0 : chosen.price;
    shippingService = { id: chosen.id, name: chosen.name, company: chosen.company, days: chosen.days, free: chosen.free || Boolean(coupon?.freeShipping) };
  } else {
    shipping = coupon?.freeShipping ? 0 : computeShipping(fullSubtotal, ship.site);
  }

  const gift = giftOf(extras.gift, ship.site);
  const total = round2(subtotal + (shipping || 0) + (gift?.price || 0));
  if (total <= 0) throw new HttpsError('failed-precondition', 'Total do pedido inválido.');
  return {
    checked,
    subtotal,
    shipping,
    shippingService,
    total,
    discount,
    pixDiscount: pixPct,
    coupon: coupon ? { code: coupon.code, type: coupon.type, value: coupon.value, discount: couponDiscount } : null,
    gift,
  };
}

// ---------------------------------------------------------------------
// Frete pelo CEP (Melhor Envio: Correios PAC e SEDEX, e outras se o dono ligar)
// ---------------------------------------------------------------------
const ME_API = 'https://melhorenvio.com.br/api/v2/me/shipment/calculate';
const ME_USER_AGENT = 'AromaSuave-Loja (loja-velas-3929.web.app)';
const DEFAULT_PACK = { weight: 0.45, width: 10, height: 12, length: 10 }; // vela de 220 g embalada

function packageOf(prod) {
  const n = (v, d) => (Number(v) > 0 ? Number(v) : d);
  return {
    weight: n(prod.shipWeight, DEFAULT_PACK.weight),
    width: n(prod.shipWidth, DEFAULT_PACK.width),
    height: n(prod.shipHeight, DEFAULT_PACK.height),
    length: n(prod.shipLength, DEFAULT_PACK.length),
  };
}

async function shippingSetup() {
  const [siteSnap, privSnap] = await Promise.all([db.doc('settings/site').get(), db.doc('private/store').get()]);
  const site = siteSnap.data() || {};
  const cfg = privSnap.data()?.shippingConfig || {};
  const token = ME_TOKEN.value().trim();
  const originCep = digits(cfg.originCep);
  const active = token.length > 40 && originCep.length === 8;
  // Transportadoras escolhidas no painel (ids do Melhor Envio). Padrão: PAC, SEDEX e Jadlog .Package.
  const chosen = Array.isArray(cfg.services) ? cfg.services.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  const services = chosen.length ? chosen : cfg.otherCarriers === true ? [] : [1, 2, 3];
  return { active, token, originCep, site, handlingDays: Math.max(0, Number(cfg.handlingDays ?? 2) || 0), services };
}

/** Consulta o Melhor Envio e devolve as opções já com frete grátis e prazo de preparo. */
async function quote(ship, destCep, loaded, subtotal) {
  if (destCep.length !== 8) throw new HttpsError('invalid-argument', 'CEP inválido.');
  const body = {
    from: { postal_code: ship.originCep },
    to: { postal_code: destCep },
    products: loaded.map((i) => ({ id: i.variant ? `${i.id}-${i.variant}` : i.id, ...i.pack, insurance_value: round2(i.price), quantity: i.qty })),
    options: { receipt: false, own_hand: false },
    ...(ship.services.length ? { services: ship.services.join(',') } : {}), // 1 = PAC, 2 = SEDEX, 3 = Jadlog .Package…
  };

  let res;
  try {
    res = await fetch(ME_API, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ship.token}`,
        'User-Agent': ME_USER_AGENT,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
  } catch (e) {
    logger.error('Melhor Envio sem resposta', { message: e?.message });
    throw new HttpsError('unavailable', 'Não foi possível calcular o frete agora. Tente de novo em instantes.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(data)) {
    logger.error('Erro do Melhor Envio', { status: res.status, body: JSON.stringify(data).slice(0, 500) });
    throw new HttpsError('unavailable', 'Não foi possível calcular o frete agora. Tente de novo em instantes.');
  }

  const freeAbove = Number(ship.site.freeShippingAbove);
  const free = Number.isFinite(freeAbove) && freeAbove > 0 && subtotal >= freeAbove;

  const options = data
    .filter((o) => !o.error && Number(o.custom_price ?? o.price) > 0)
    .map((o) => ({
      id: o.id,
      name: o.name,
      company: o.company?.name || '',
      logo: o.company?.picture || '',
      price: round2(Number(o.custom_price ?? o.price)),
      days: (Number(o.custom_delivery_time ?? o.delivery_time) || 0) + ship.handlingDays,
      free: false,
    }))
    .sort((a, b) => a.price - b.price);

  // Frete grátis vale para a opção mais barata (as outras continuam pagas).
  if (free && options.length) options[0] = { ...options[0], price: 0, free: true };
  return options;
}

// Proteção contra abuso do cálculo de frete (que é público): limite por IP e
// cache das cotações repetidas. Fica na memória de cada servidor (até 10).
const QUOTE_LIMIT = 30; // cotações por minuto, por IP
const quoteHits = new Map();
const quoteCache = new Map();
function quoteAllowed(ip) {
  const now = Date.now();
  const h = quoteHits.get(ip);
  if (!h || h.reset < now) {
    if (quoteHits.size > 5000) quoteHits.clear();
    quoteHits.set(ip, { count: 1, reset: now + 60_000 });
    return true;
  }
  h.count += 1;
  return h.count <= QUOTE_LIMIT;
}

/** Cálculo de frete pelo CEP (página do produto e finalizar compra). */
export const quoteShipping = onCall({ secrets: [ME_TOKEN] }, async (request) => {
  const ip = String(request.rawRequest?.ip || request.rawRequest?.headers?.['x-forwarded-for'] || 'sem-ip').split(',')[0].trim();
  if (!quoteAllowed(ip)) throw new HttpsError('resource-exhausted', 'Muitas consultas de frete. Espere um minuto e tente de novo.');
  const cep = digits(request.data?.cep);
  if (cep.length !== 8) throw new HttpsError('invalid-argument', 'CEP inválido.');
  const raw = Array.isArray(request.data?.items) ? request.data.items.slice(0, 30) : [];
  const ship = await shippingSetup();
  if (!ship.active) return { active: false, options: [] };
  const loaded = await loadItems(raw.map((i) => ({ id: String(i?.id || ''), variant: i?.variant || '', qty: i?.qty })));
  const subtotal = round2(loaded.reduce((s, i) => s + i.price * i.qty, 0));

  const key = JSON.stringify([cep, ship.services, ship.originCep, loaded.map((i) => [i.id, i.variant, i.qty, i.price, i.pack.weight])]);
  const hit = quoteCache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;

  const options = await quote(ship, cep, loaded, subtotal);
  const value = { active: true, options: options.map(({ id, name, company, logo, price, days, free }) => ({ id, name, company, logo, price, days, free })) };
  if (quoteCache.size > 500) quoteCache.clear();
  quoteCache.set(key, { value, until: Date.now() + 10 * 60_000 });
  return value;
});

/** Frete simples configurado no painel: valor fixo e frete grátis acima de um valor. */
function computeShipping(subtotal, site) {
  const raw = site.shippingFee;
  if (raw === null || raw === undefined || raw === '') return null;
  const fee = Number(raw);
  if (!Number.isFinite(fee)) return null;
  const freeAbove = Number(site.freeShippingAbove);
  if (Number.isFinite(freeAbove) && freeAbove > 0 && subtotal >= freeAbove) return 0;
  return round2(Math.max(0, fee));
}

// ---------------------------------------------------------------------
// 1) Pagar um pedido (cartão ou Pix)
// ---------------------------------------------------------------------
export const payOrder = onCall({ secrets: [MP_ACCESS_TOKEN, ME_TOKEN] }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta para pagar.');
  const { orderId: rawId, method, cpf, card, shippingServiceId, couponCode: rawCoupon, gift: rawGift } = request.data || {};
  const orderId = safeId(rawId);
  if (!['pix', 'card'].includes(method)) throw new HttpsError('invalid-argument', 'Forma de pagamento inválida.');
  if (!validCPF(cpf)) throw new HttpsError('invalid-argument', 'CPF inválido. Confira os números.');
  if (method === 'card' && (!card?.token || !card?.paymentMethodId)) throw new HttpsError('invalid-argument', 'Dados do cartão incompletos.');

  const orderRef = db.doc(`orders/${orderId}`);
  const snap = await orderRef.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Pedido não encontrado.');
  const order = snap.data();
  if (order.uid !== request.auth.uid) throw new HttpsError('permission-denied', 'Este pedido não é seu.');
  if (order.status !== 'aguardando_pagamento') throw new HttpsError('failed-precondition', 'Este pedido já foi pago ou cancelado.');
  const prev = order.payment || {};
  if (['approved', 'in_process'].includes(prev.status)) throw new HttpsError('failed-precondition', 'Este pedido já tem um pagamento em andamento.');

  // Se havia um Pix aberto e o cliente decidiu pagar de novo, cancela o Pix antigo
  // para não correr o risco de cobrar duas vezes.
  if (prev.mpOrderId && prev.status === 'pending') {
    try {
      await new Order(mp()).cancel({ id: prev.mpOrderId, requestOptions: { idempotencyKey: randomUUID() } });
    } catch (e) {
      const current = await new Order(mp()).get({ id: prev.mpOrderId }).catch(() => null);
      if (current && simpleStatus(current) === 'approved') {
        await applyMpOrder(current);
        throw new HttpsError('failed-precondition', 'O Pix anterior deste pedido já foi pago.');
      }
    }
  }

  const { checked, subtotal, shipping, shippingService, total, discount, pixDiscount, coupon, gift } = await priceOrder(order, shippingServiceId, method, {
    couponCode: rawCoupon ? couponCode(rawCoupon) : '',
    gift: rawGift,
  });
  const fullName = String(order.customer?.name || '').trim();
  const [firstName, ...rest] = fullName.split(/\s+/);
  const uf = String(order.address?.state || '').toUpperCase();

  const paymentMethod =
    method === 'pix'
      ? { id: 'pix', type: 'bank_transfer' }
      : {
          id: String(card.paymentMethodId),
          type: ['debit_card', 'prepaid_card'].includes(card.paymentType) ? card.paymentType : 'credit_card',
          token: String(card.token),
          // Parcelas só existem no crédito (débito/pré-pago não aceitam o campo).
          ...(card.paymentType === 'debit_card' || card.paymentType === 'prepaid_card'
            ? {}
            : { installments: Math.min(MAX_INSTALLMENTS, Math.max(1, Math.floor(Number(card.installments) || 1))) }),
          statement_descriptor: STATEMENT_DESCRIPTOR,
        };

  const items = checked.map((i) => ({ external_code: i.id, title: i.name, quantity: i.qty, unit_price: money(i.price) }));
  if (shipping) items.push({ external_code: 'frete', title: shippingService ? `Frete ${shippingService.name}` : 'Frete', quantity: 1, unit_price: money(shipping) });
  if (gift?.price) items.push({ external_code: 'presente', title: 'Embalagem de presente', quantity: 1, unit_price: money(gift.price) });

  const body = {
    type: 'online',
    processing_mode: 'automatic',
    total_amount: money(total),
    external_reference: orderId,
    description: `Pedido ${orderId.slice(0, 8).toUpperCase()}`,
    items,
    payer: {
      email: order.customer?.email,
      ...(firstName ? { first_name: firstName } : {}),
      ...(rest.length ? { last_name: rest.join(' ') } : {}),
      identification: { type: 'CPF', number: digits(cpf) },
    },
    ...(/^[A-Z]{2}$/.test(uf) ? { config: { location: { state_id: `BR-${uf}` } } } : {}),
    transactions: {
      payments: [
        {
          amount: money(total),
          payment_method: paymentMethod,
          ...(method === 'pix' ? { expiration_time: PIX_EXPIRATION } : {}),
        },
      ],
    },
  };

  // Guarda os valores conferidos antes de cobrar.
  await orderRef.update({ items: checked, subtotal, shipping, shippingService, total, discount, pixDiscount, coupon, gift });
  // CPF completo fica numa área que só o servidor e o dono leem (usado na declaração de conteúdo da etiqueta).
  await orderRef.collection('private').doc('data').set({ cpf: digits(cpf), updatedAt: FieldValue.serverTimestamp() }, { merge: true });

  let mpOrder;
  try {
    mpOrder = await new Order(mp()).create({ body, requestOptions: { idempotencyKey: randomUUID() } });
  } catch (e) {
    // Recusa de cartão volta como erro 402 com os dados da order dentro da mensagem.
    let failed = null;
    try {
      failed = JSON.parse(e?.message || '{}')?.data || null;
    } catch {
      failed = null;
    }
    failed = failed || e?.error?.data || e?.data || null;
    if (failed?.id && failed?.external_reference === orderId) {
      mpOrder = failed;
    } else {
      logger.error('Erro ao criar order', { orderId, method, mpError: e?.message, mpStatus: e?.status, mpErrors: JSON.stringify(e?.errors || e?.cause || null) });
      const code = e?.errors?.[0]?.code || '';
      const detail = JSON.stringify(e?.errors || '');
      if (method === 'card' && /token|card/i.test(detail)) throw new HttpsError('invalid-argument', DECLINE.invalid_card_token);
      if (code === 'idempotency_key_already_used') throw new HttpsError('aborted', 'Pagamento já enviado. Aguarde um instante.');
      throw new HttpsError('unavailable', 'Não foi possível processar o pagamento agora. Tente de novo em instantes.');
    }
  }

  const result = await applyMpOrder(mpOrder, { method, cpfLast: digits(cpf).slice(-3) });
  const status = result?.status || simpleStatus(mpOrder);
  const pay = mpOrder.transactions?.payments?.[0] || {};

  if (status === 'rejected') {
    return { status, message: declineMessage(pay.status_detail || mpOrder.status_detail) };
  }
  return { status };
});

// ---------------------------------------------------------------------
// 2) Aviso do Mercado Pago (webhook, evento "Order")
// ---------------------------------------------------------------------
export const mpWebhook = onRequest({ secrets: [MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET] }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  const type = req.query.type || req.body?.type;
  const dataId = String(req.query['data.id'] || req.body?.data?.id || '');
  if (type !== 'order' || !dataId) {
    res.status(200).send('ignored');
    return;
  }

  if (!validSignature(req, dataId)) {
    res.status(401).send('invalid signature');
    return;
  }

  try {
    const mpOrder = await new Order(mp()).get({ id: dataId });
    await applyMpOrder(mpOrder, { liveMode: req.body?.live_mode });
    res.status(200).send('ok');
  } catch (e) {
    // Erro 500 faz o Mercado Pago tentar de novo mais tarde.
    logger.error('Erro ao processar webhook', { dataId, mpError: e?.message });
    res.status(500).send('error');
  }
});

function validSignature(req, dataId) {
  const secret = MP_WEBHOOK_SECRET.value().trim();
  const base = { xSignature: req.get('x-signature'), xRequestId: req.get('x-request-id'), secret };
  // A documentação pede o id em minúsculas quando ele tem letras; testamos as duas formas.
  for (const id of [...new Set([dataId, dataId.toLowerCase()])]) {
    try {
      WebhookSignatureValidator.validate({ ...base, dataId: id });
      return true;
    } catch (e) {
      if (!(e instanceof InvalidWebhookSignatureError)) throw e;
      if (e.reason !== SignatureFailureReason.SignatureMismatch) {
        logger.warn('Webhook com assinatura inválida', { reason: e.reason, requestId: e.requestId });
        return false;
      }
    }
  }
  logger.warn('Webhook com assinatura inválida', { reason: 'SignatureMismatch', requestId: base.xRequestId });
  return false;
}

// ---------------------------------------------------------------------
// 3) Conferência sob demanda (ex.: tela do Pix aguardando pagamento)
// ---------------------------------------------------------------------
export const syncPayment = onCall({ secrets: [MP_ACCESS_TOKEN] }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta.');
  const orderId = safeId(request.data?.orderId);

  const snap = await db.doc(`orders/${orderId}`).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Pedido não encontrado.');
  if (snap.data().uid !== request.auth.uid && !isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Pedido não encontrado.');
  const mpOrderId = snap.data().payment?.mpOrderId;
  if (!mpOrderId) return { status: null };

  const mpOrder = await new Order(mp()).get({ id: mpOrderId });
  if (mpOrder.external_reference !== orderId) throw new HttpsError('permission-denied', 'Pagamento não pertence a este pedido.');
  const result = await applyMpOrder(mpOrder);
  return { status: result?.status || null };
});

// ---------------------------------------------------------------------
// Atualiza o pedido do site a partir de uma order do Mercado Pago.
// Pode ser chamado várias vezes para a mesma order sem problema.
// ---------------------------------------------------------------------
async function applyMpOrder(mpOrder, extra = {}) {
  const orderId = mpOrder?.external_reference;
  if (!orderId) return null;

  const payments = mpOrder.transactions?.payments || [];
  const last = payments[payments.length - 1] || {};
  const pm = last.payment_method || {};
  const paid = Number(mpOrder.total_paid_amount || last.paid_amount || 0) || 0;
  const status = simpleStatus(mpOrder);

  const orderRef = db.doc(`orders/${orderId}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return null;
    const order = snap.data();
    const prev = order.payment || {};

    // Avisos de uma tentativa antiga (substituída por outra) não mexem no pedido,
    // a não ser que ela tenha sido paga.
    if (prev.mpOrderId && prev.mpOrderId !== mpOrder.id && status !== 'approved') {
      return { status: prev.status };
    }

    const amountOk = paid + 0.01 >= Number(order.total || 0);
    const method = extra.method || (pm.id === 'pix' ? 'pix' : pm.type ? 'card' : prev.method || '');
    const info = {
      provider: 'mercadopago',
      mpOrderId: mpOrder.id,
      orderStatus: mpOrder.status || '',
      status,
      statusDetail: last.status_detail || mpOrder.status_detail || '',
      paymentId: last.id || '',
      method,
      brand: pm.id || '',
      type: pm.type || '',
      installments: pm.installments || 1,
      paidAmount: paid,
      amountOk,
      updatedAt: FieldValue.serverTimestamp(),
      ...(extra.cpfLast ? { cpfLast: extra.cpfLast } : prev.cpfLast ? { cpfLast: prev.cpfLast } : {}),
      ...(typeof extra.liveMode === 'boolean' ? { test: !extra.liveMode } : prev.test !== undefined ? { test: prev.test } : {}),
      ...(prev.refundedAmount ? { refundedAmount: prev.refundedAmount, refunds: prev.refunds || [] } : {}),
    };

    // Dados do Pix (QR Code), mantidos enquanto o Pix estiver aberto.
    if (pm.id === 'pix' && (pm.qr_code || prev.pix?.qrCode)) {
      info.pix = {
        qrCode: pm.qr_code || prev.pix?.qrCode || '',
        qrCodeBase64: pm.qr_code_base64 || prev.pix?.qrCodeBase64 || '',
        ticketUrl: pm.ticket_url || prev.pix?.ticketUrl || '',
        expiresAt: last.date_of_expiration || prev.pix?.expiresAt || new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      };
    }
    if (status === 'approved' && info.pix) {
      info.pix = { ...info.pix, qrCode: '', qrCodeBase64: '' }; // não precisa mais do QR depois de pago
    }

    // Todas as leituras precisam vir antes das escritas na transação.
    const update = { payment: info };
    let stockWrites = [];
    let countCoupon = null;
    if (status === 'approved' && amountOk && !order.stockDeducted) {
      stockWrites = await stockWritesFor(tx, order.items || [], -1);
      update.stockDeducted = true;
      // Conta 1 uso do cupom quando o pagamento é aprovado (uma vez só).
      if (order.coupon?.code && !order.couponCounted) {
        countCoupon = db.doc(`coupons/${order.coupon.code}`);
        update.couponCounted = true;
      }
    }

    if (status === 'approved' && amountOk) {
      if (order.status === 'aguardando_pagamento' || order.status === 'cancelado') {
        update.status = 'pago';
        update.paidAt = FieldValue.serverTimestamp();
      }
    } else if (status === 'approved') {
      logger.error('Valor pago diferente do pedido', { orderId, paid, total: order.total });
    } else if (status === 'refunded' || status === 'charged_back') {
      update.status = 'cancelado';
    }

    stockWrites.forEach((w) => tx.update(w.ref, w.patch));
    if (countCoupon) tx.set(countCoupon, { uses: FieldValue.increment(1) }, { merge: true });
    tx.update(orderRef, update);
    return { status };
  });
}

/**
 * Traduz o estado da order do Mercado Pago para um estado simples usado no site:
 * approved | pending | in_process | rejected | expired | cancelled | refunded |
 * partially_refunded | charged_back | created
 */
function simpleStatus(mpOrder) {
  const pays = mpOrder.transactions?.payments || [];
  const last = pays[pays.length - 1] || {};
  const os = String(mpOrder.status || '').toLowerCase();
  const od = String(mpOrder.status_detail || '').toLowerCase();
  const ps = String(last.status || '').toLowerCase();
  const pd = String(last.status_detail || '').toLowerCase();

  if (od === 'partially_refunded' || pd === 'partially_refunded') return 'partially_refunded';
  if (os === 'refunded' || ps === 'refunded') return 'refunded';
  if (os === 'charged_back' || ps === 'charged_back') return 'charged_back';
  if (os === 'processed' || ps === 'processed' || ps === 'approved' || od === 'accredited') return 'approved';
  if (os === 'expired' || ps === 'expired') return 'expired';
  if (os === 'canceled' || os === 'cancelled' || ps === 'canceled') return 'cancelled';
  if (os === 'failed' || ps === 'failed' || ps === 'rejected') return 'rejected';
  if (os === 'action_required' || ps === 'action_required') return 'pending';
  if (os === 'processing' || ps === 'processing' || os === 'in_review' || ps === 'in_review') return 'in_process';
  return pays.length ? 'pending' : 'created';
}

// ---------------------------------------------------------------------
// 4) Reembolso (só o dono da loja, pelo painel)
// ---------------------------------------------------------------------
export const refundPayment = onCall({ secrets: [MP_ACCESS_TOKEN] }, async (request) => {
  if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Só o dono da loja pode fazer reembolsos.');

  const orderId = safeId(request.data?.orderId);
  const reason = String(request.data?.reason || '').slice(0, 300);
  const restock = request.data?.restock === true;
  const wanted = request.data?.amount === undefined || request.data?.amount === null ? null : round2(Number(request.data.amount));
  if (!orderId) throw new HttpsError('invalid-argument', 'Pedido não informado.');

  const orderRef = db.doc(`orders/${orderId}`);
  const snap = await orderRef.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Pedido não encontrado.');
  const order = snap.data();
  const pay = order.payment || {};
  if (!pay.mpOrderId || !['approved', 'partially_refunded'].includes(pay.status)) {
    throw new HttpsError('failed-precondition', 'Este pedido não tem um pagamento aprovado para reembolsar.');
  }

  const paid = round2(Number(pay.paidAmount) || Number(order.total) || 0);
  const already = round2(Number(pay.refundedAmount) || 0);
  const remaining = round2(paid - already);
  if (remaining <= 0) throw new HttpsError('failed-precondition', 'Este pedido já foi reembolsado por completo.');

  const amount = wanted === null ? remaining : wanted;
  if (!Number.isFinite(amount) || amount <= 0) throw new HttpsError('invalid-argument', 'Valor de reembolso inválido.');
  if (amount > remaining + 0.001) throw new HttpsError('invalid-argument', `O máximo que ainda dá para devolver é R$ ${remaining.toFixed(2).replace('.', ',')}.`);

  const full = Math.abs(amount - remaining) < 0.005;
  const body = full && already === 0 ? undefined : { transactions: [{ id: pay.paymentId, amount: money(amount) }] };

  try {
    await new Order(mp()).refund({ id: pay.mpOrderId, ...(body ? { body } : {}), requestOptions: { idempotencyKey: randomUUID() } });
  } catch (e) {
    logger.error('Erro no reembolso', { orderId, mpError: e?.message, mpErrors: JSON.stringify(e?.errors || e?.cause || null) });
    const detail = e?.errors?.[0]?.message || e?.message || '';
    throw new HttpsError('unavailable', `O Mercado Pago não aceitou o reembolso${detail ? `: ${detail}` : ''}. Confira no painel do Mercado Pago.`);
  }

  const refunded = round2(already + amount);
  const fullyRefunded = refunded + 0.005 >= paid;

  await db.runTransaction(async (tx) => {
    const fresh = (await tx.get(orderRef)).data();
    const items = fresh.items || [];
    const giveBack = fullyRefunded && restock && fresh.stockDeducted;
    const writes = giveBack ? await stockWritesFor(tx, items, +1) : [];
    writes.forEach((w) => tx.update(w.ref, w.patch));

    tx.update(orderRef, {
      'payment.refundedAmount': refunded,
      'payment.status': fullyRefunded ? 'refunded' : 'partially_refunded',
      'payment.refunds': FieldValue.arrayUnion({ amount, reason, at: new Date().toISOString(), by: request.auth.token.email || request.auth.uid }),
      ...(fullyRefunded ? { status: 'cancelado' } : {}),
      ...(giveBack ? { stockDeducted: false } : {}),
    });
  });

  return { refunded, fullyRefunded };
});

// ---------------------------------------------------------------------
// Etiqueta do Melhor Envio pelo painel (só o dono).
//  cart  -> coloca o envio no carrinho do Melhor Envio (não cobra nada)
//  buy   -> paga com o SALDO da carteira do Melhor Envio e gera a etiqueta
//  print -> link do PDF da etiqueta
//  track -> busca o código de rastreio
//  cancel-> tira do carrinho (só antes de pagar)
// O token precisa das permissões: cart-read, cart-write, shipping-calculate,
// shipping-checkout, shipping-generate, shipping-print, shipping-tracking, orders-read.
// ---------------------------------------------------------------------
const ME_BASE = 'https://melhorenvio.com.br/api/v2/me';

async function meCall(token, method, path, body) {
  let res;
  try {
    res = await fetch(`${ME_BASE}${path}`, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'User-Agent': ME_USER_AGENT },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new HttpsError('unavailable', 'O Melhor Envio não respondeu. Tente de novo em instantes.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    logger.error('Melhor Envio recusou', { path, status: res.status, body: JSON.stringify(data).slice(0, 600) });
    if (res.status === 401 || res.status === 403) {
      throw new HttpsError('failed-precondition', 'O token do Melhor Envio não tem permissão para etiquetas. Gere um token novo com as permissões de etiqueta (veja em Frete) e rode o configurar-melhorenvio.bat.');
    }
    const detail = data?.errors ? Object.values(data.errors).flat().join(' ') : data?.message || data?.error || '';
    throw new HttpsError('failed-precondition', `Melhor Envio: ${detail || 'não foi possível concluir.'}`.slice(0, 400));
  }
  return data;
}

export const meLabel = onCall({ secrets: [ME_TOKEN], timeoutSeconds: 60 }, async (request) => {
  if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Só a loja pode gerar etiquetas.');
  const action = String(request.data?.action || '');
  const orderId = safeId(request.data?.orderId);
  const token = ME_TOKEN.value().trim();
  if (token.length < 40) throw new HttpsError('failed-precondition', 'Conecte o Melhor Envio primeiro (configurar-melhorenvio.bat).');
  const ref = db.doc(`orders/${orderId}`);
  const order = (await ref.get()).data();
  if (!order) throw new HttpsError('not-found', 'Pedido não encontrado.');
  const label = order.label || {};

  if (action === 'cart') {
    if (!BOUGHT.includes(order.status)) throw new HttpsError('failed-precondition', 'Só dá para gerar etiqueta de pedido pago.');
    if (label.meId && label.status !== 'canceled') throw new HttpsError('failed-precondition', 'Este pedido já tem etiqueta em andamento.');
    const service = Number(order.shippingService?.id);
    if (!service) throw new HttpsError('failed-precondition', 'Este pedido não foi calculado pelo Melhor Envio (frete fixo). Gere a etiqueta no site do Melhor Envio.');
    if (![1, 2, 17].includes(service)) {
      throw new HttpsError('failed-precondition', 'Por enquanto a etiqueta pelo painel funciona para Correios (PAC/SEDEX). Para outras transportadoras, gere no site do Melhor Envio.');
    }
    const priv = (await db.doc('private/store').get()).data() || {};
    const s = priv.labelSender || {};
    const need = ['name', 'phone', 'email', 'document', 'street', 'number', 'district', 'city', 'state', 'cep'].filter((k) => !String(s[k] || '').trim());
    if (need.length) throw new HttpsError('failed-precondition', 'Preencha o remetente completo em Painel → Frete → "Remetente da etiqueta".');
    const cpf = (await db.doc(`orders/${orderId}/private/data`).get()).data()?.cpf || '';
    if (digits(cpf).length !== 11) throw new HttpsError('failed-precondition', 'Não encontramos o CPF do cliente neste pedido (pedidos antigos não guardavam). Gere esta etiqueta no site do Melhor Envio.');

    const a = order.address || {};
    const items = order.items || [];
    const packs = await loadItems(items.map((i) => ({ id: i.id, variant: i.variant || '', qty: i.qty }))).catch(() => null);
    // Volume único: soma dos pesos; caixa = maior largura/comprimento e soma das alturas.
    const vol = (packs || []).reduce(
      (v, i) => ({
        weight: v.weight + i.pack.weight * i.qty,
        width: Math.max(v.width, i.pack.width),
        length: Math.max(v.length, i.pack.length),
        height: v.height + i.pack.height * i.qty,
      }),
      { weight: 0, width: 0, length: 0, height: 0 },
    );
    const goods = round2(items.reduce((t, i) => t + (Number(i.listPrice ?? i.price) || 0) * (Number(i.qty) || 0), 0));
    const body = {
      service,
      from: {
        name: s.name, phone: digits(s.phone), email: s.email, document: digits(s.document).length === 11 ? digits(s.document) : undefined,
        company_document: digits(s.document).length === 14 ? digits(s.document) : undefined,
        address: s.street, complement: s.complement || '', number: s.number, district: s.district, city: s.city,
        country_id: 'BR', postal_code: digits(s.cep), state_abbr: String(s.state).toUpperCase(),
      },
      to: {
        name: order.customer?.name || '', phone: digits(order.customer?.phone), email: order.customer?.email || '', document: digits(cpf),
        address: a.street || '', complement: a.complement || '', number: a.number || 's/n', district: a.neighborhood || '', city: a.city || '',
        country_id: 'BR', postal_code: digits(a.cep), state_abbr: String(a.state || '').toUpperCase(),
      },
      products: items.map((i) => ({ name: String(i.name).slice(0, 100), quantity: Number(i.qty) || 1, unitary_value: round2(Number(i.listPrice ?? i.price) || 0) })),
      volumes: packs ? [{ height: Math.min(100, Math.ceil(vol.height)), width: Math.ceil(vol.width), length: Math.ceil(vol.length), weight: round2(vol.weight) }] : undefined,
      options: { insurance_value: goods, receipt: false, own_hand: false, reverse: false, non_commercial: true, platform: 'Aroma Suave', tags: [{ tag: orderId.slice(0, 8).toUpperCase() }] },
    };
    const cart = await meCall(token, 'POST', '/cart', body);
    const info = { meId: cart.id, protocol: cart.protocol || '', price: Number(cart.price) || null, service, status: 'cart', updatedAt: FieldValue.serverTimestamp() };
    await ref.update({ label: info });
    return { ...info, updatedAt: null };
  }

  if (!label.meId) throw new HttpsError('failed-precondition', 'Prepare a etiqueta primeiro.');

  if (action === 'cancel') {
    if (label.status !== 'cart') throw new HttpsError('failed-precondition', 'A etiqueta já foi paga. Para cancelar, use o site do Melhor Envio (o valor volta para a carteira).');
    await meCall(token, 'DELETE', `/cart/${encodeURIComponent(label.meId)}`);
    await ref.update({ label: FieldValue.delete() });
    return { status: 'removed' };
  }

  if (action === 'buy') {
    if (label.status === 'cart') {
      await meCall(token, 'POST', '/shipment/checkout', { orders: [label.meId] });
      await ref.update({ 'label.status': 'paid', 'label.paidAt': FieldValue.serverTimestamp() });
    }
    await meCall(token, 'POST', '/shipment/generate', { orders: [label.meId] });
    const print = await meCall(token, 'POST', '/shipment/print', { mode: 'public', orders: [label.meId] });
    await ref.update({ 'label.status': 'generated', 'label.url': print?.url || '' });
    return { status: 'generated', url: print?.url || '' };
  }

  if (action === 'print') {
    const print = await meCall(token, 'POST', '/shipment/print', { mode: 'public', orders: [label.meId] });
    await ref.update({ 'label.url': print?.url || '' });
    return { url: print?.url || '' };
  }

  if (action === 'track') {
    const info = await meCall(token, 'GET', `/orders/${encodeURIComponent(label.meId)}`);
    const code = info?.tracking || info?.self_tracking || '';
    const patch = { 'label.status': info?.status || label.status, 'label.tracking': code };
    if (code && !order.trackingCode) {
      patch.trackingCode = code;
      patch.carrier = 'Correios';
    }
    await ref.update(patch);
    return { tracking: code, status: info?.status || '' };
  }

  throw new HttpsError('invalid-argument', 'Ação inválida.');
});

// ---------------------------------------------------------------------
// "Avise-me quando chegar": quando o estoque volta, avisa pelo chat do site.
// (O banco fica nos EUA, então este gatilho roda em us-central1.)
// ---------------------------------------------------------------------
export const notifyBackInStock = onDocumentUpdated({ document: 'products/{id}', region: 'us-central1' }, async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || after.active === false) return;
  const id = event.params.id;
  const stockOf = (p, variant) => {
    if (variant && Array.isArray(p.variants)) return Number(p.variants.find((v) => v.id === variant)?.stock) || 0;
    return Number(p.stock) || 0;
  };
  // Só faz algo se algum estoque aumentou.
  const grew = Number(after.stock) > Number(before.stock) || (after.variants || []).some((v) => Number(v.stock) > stockOf(before, v.id));
  if (!grew) return;

  const alerts = await db.collection('stockAlerts').where('productId', '==', id).get();
  for (const a of alerts.docs) {
    const al = a.data();
    if (stockOf(after, al.variant) <= 0) continue; // esse tamanho continua esgotado
    if (!SAFE_ID.test(String(al.uid || ''))) {
      await a.ref.delete();
      continue;
    }
    const name = `${after.name}${al.variantLabel ? ` (${al.variantLabel})` : ''}`;
    const text = `Boa notícia! A vela "${name}" que você pediu para avisar voltou ao estoque. Garanta a sua: ${SITE}/produto/${id}`;
    const user = (await db.doc(`users/${al.uid}`).get()).data() || {};
    const conv = db.doc(`conversations/${al.uid}`);
    const batch = db.batch();
    batch.set(conv.collection('messages').doc(), { text, from: 'loja', createdAt: FieldValue.serverTimestamp() });
    batch.set(
      conv,
      {
        name: user.name || '',
        email: user.email || '',
        photoURL: user.photoURL || '',
        lastMessage: text.slice(0, 140),
        lastFrom: 'loja',
        unreadByUser: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    batch.delete(a.ref);
    await batch.commit();
  }
});

// ---------------------------------------------------------------------
// Prévia ao compartilhar link de vela (WhatsApp, Instagram, Facebook…).
// O site é montado no navegador; quem gera a prévia não roda JavaScript.
// Esta função devolve a mesma página do site com título, foto e preço da vela.
// ---------------------------------------------------------------------
const SITE = 'https://loja-velas-3929.web.app';
let shellCache = { html: '', until: 0 };
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const brl = (n) => `R$ ${Number(n || 0).toFixed(2).replace('.', ',')}`;

async function siteShell() {
  if (shellCache.html && shellCache.until > Date.now()) return shellCache.html;
  const res = await fetch(`${SITE}/index.html`, { signal: AbortSignal.timeout(8000) });
  const html = await res.text();
  if (res.ok && html.includes('<div id="root">')) shellCache = { html, until: Date.now() + 60_000 };
  return html;
}

export const pageMeta = onRequest({ memory: '256MiB', maxInstances: 5 }, async (req, res) => {
  let html;
  try {
    html = await siteShell();
  } catch (e) {
    logger.error('pageMeta sem página base', { message: e?.message });
    res.redirect(302, '/');
    return;
  }
  try {
    const id = (req.path.match(/^\/produto\/([A-Za-z0-9_-]{1,128})/) || [])[1];
    const snap = id ? await db.doc(`products/${id}`).get() : null;
    const p = snap?.exists && snap.data().active !== false ? snap.data() : null;
    if (p) {
      const vs = Array.isArray(p.variants) ? p.variants : [];
      const from = vs.length > 1 && new Set(vs.map((v) => Number(v.price))).size > 1;
      const priceText = `${from ? 'A partir de ' : ''}${brl(p.price)}`;
      const title = `${p.name} · ${priceText} | Aroma Suave`;
      const desc = `${priceText}${Number(p.compareAtPrice) > Number(p.price) ? ` (de ${brl(p.compareAtPrice)})` : ''}. ${String(p.description || 'Vela aromática artesanal feita à mão.').slice(0, 160)}`;
      const img0 = p.images?.[0]?.url || '/brand/og.jpg';
      const image = img0.startsWith('http') ? img0 : `${SITE}${img0}`;
      const url = `${SITE}/produto/${id}`;
      const tags = [
        ['og:type', 'product'],
        ['og:title', title],
        ['og:description', desc],
        ['og:image', image],
        ['og:url', url],
        ['product:price:amount', Number(p.price).toFixed(2)],
        ['product:price:currency', 'BRL'],
      ];
      // Tira as tags padrão da página e coloca as da vela.
      html = html
        .replace(/<meta property="og:(title|description|image|type)"[^>]*>\s*/g, '')
        .replace(/<meta property="og:image:(width|height)"[^>]*>\s*/g, '')
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
        .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
        .replace('</head>', `${tags.map(([k, v]) => `    <meta property="${k}" content="${esc(v)}" />`).join('\n')}\n    <link rel="canonical" href="${esc(url)}" />\n  </head>`);
    }
  } catch (e) {
    logger.warn('pageMeta sem dados da vela', { message: e?.message });
  }
  res.set('Cache-Control', 'public, max-age=0, s-maxage=60');
  res.status(200).send(html);
});

// ---------------------------------------------------------------------
// 5) Avaliações de produto — só quem comprou (pedido pago) pode avaliar.
// ---------------------------------------------------------------------
const BOUGHT_STATUS = ['pago', 'em_preparo', 'enviado', 'entregue'];
const cleanText = (s, max) =>
  String(s || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
/** "Ana Souza" -> "Ana S." (não expõe o nome completo do cliente). */
const publicName = (full) => {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Cliente';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

/** Recalcula média e quantidade de avaliações visíveis da vela. */
async function refreshRating(productId) {
  const snap = await db.collection('reviews').where('productId', '==', productId).where('hidden', '==', false).get();
  const ratings = snap.docs.map((d) => Number(d.data().rating) || 0).filter((n) => n >= 1 && n <= 5);
  const count = ratings.length;
  const avg = count ? Math.round((ratings.reduce((s, n) => s + n, 0) / count) * 10) / 10 : 0;
  await db.doc(`products/${productId}`).update({ ratingAvg: avg, ratingCount: count }).catch(() => {});
}

/** Pedido pago deste cliente que tem a vela (ou null). */
async function purchaseOf(uid, productId) {
  const orders = await db.collection('orders').where('uid', '==', uid).get();
  const found = orders.docs.find((d) => BOUGHT_STATUS.includes(d.data().status) && (d.data().items || []).some((i) => String(i.id) === productId));
  return found ? found.id : null;
}

export const submitReview = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta para avaliar.');
  const uid = request.auth.uid;
  const productId = safeId(request.data?.productId, 'Produto');
  const rating = Math.floor(Number(request.data?.rating));
  if (!(rating >= 1 && rating <= 5)) throw new HttpsError('invalid-argument', 'Escolha de 1 a 5 estrelas.');
  const text = cleanText(request.data?.text, 1000);
  if (text.length > 0 && text.length < 3) throw new HttpsError('invalid-argument', 'Escreva um pouco mais sobre a vela.');

  const prod = await db.doc(`products/${productId}`).get();
  if (!prod.exists) throw new HttpsError('not-found', 'Vela não encontrada.');
  const orderId = await purchaseOf(uid, productId);
  if (!orderId) throw new HttpsError('permission-denied', 'Só quem comprou esta vela pode avaliar. A avaliação libera depois que o pagamento é aprovado.');

  const user = (await db.doc(`users/${uid}`).get()).data() || {};
  const ref = db.doc(`reviews/${productId}_${uid}`);
  const prev = await ref.get();
  await ref.set(
    {
      productId,
      productName: String(prod.data().name || ''),
      uid,
      orderId,
      name: publicName(user.name || request.auth.token.name),
      photoURL: String(user.photoURL || request.auth.token.picture || '').slice(0, 1000),
      rating,
      text,
      // Se a loja tinha escondido, continua escondida depois da edição.
      hidden: prev.exists ? prev.data().hidden === true : false,
      updatedAt: FieldValue.serverTimestamp(),
      ...(prev.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    },
    { merge: true },
  );
  await refreshRating(productId);
  return { ok: true, edited: prev.exists };
});

/** Apaga a avaliação (o próprio autor ou o admin). */
export const removeReview = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na sua conta.');
  const id = safeId(request.data?.reviewId, 'Avaliação');
  const ref = db.doc(`reviews/${id}`);
  const snap = await ref.get();
  if (!snap.exists) return { ok: true };
  if (snap.data().uid !== request.auth.uid && !isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Você não pode apagar esta avaliação.');
  await ref.delete();
  await refreshRating(snap.data().productId);
  return { ok: true };
});

/** Admin: esconder/mostrar e responder uma avaliação. */
export const moderateReview = onCall(async (request) => {
  if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Só a loja pode moderar avaliações.');
  const id = safeId(request.data?.reviewId, 'Avaliação');
  const ref = db.doc(`reviews/${id}`);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Avaliação não encontrada.');
  const patch = {};
  if (typeof request.data?.hidden === 'boolean') patch.hidden = request.data.hidden;
  if (typeof request.data?.reply === 'string') {
    const reply = cleanText(request.data.reply, 1000);
    patch.reply = reply ? { text: reply, at: new Date().toISOString() } : FieldValue.delete();
  }
  if (!Object.keys(patch).length) return { ok: true };
  await ref.update(patch);
  if ('hidden' in patch) await refreshRating(snap.data().productId);
  return { ok: true };
});
