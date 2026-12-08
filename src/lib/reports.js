// Contas dos relatórios do painel (tudo calculado no navegador do dono, com os pedidos que ele já lê).

export const PAID = ['pago', 'em_preparo', 'enviado', 'entregue'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const toDate = (ts) => (ts?.seconds ? new Date(ts.seconds * 1000) : ts instanceof Date ? ts : null);

/** Valor que ficou com a loja (pago menos reembolsado). */
export const netOf = (o) => Math.max(0, (Number(o.total) || 0) - (Number(o.payment?.refundedAmount) || 0));

/** Velas (e tamanhos) com estoque no limite ou abaixo. */
export function lowStockItems(products, limit = 3) {
  const out = [];
  for (const p of products) {
    if (p.active === false) continue;
    if (Array.isArray(p.variants) && p.variants.length) {
      p.variants.forEach((v) => Number(v.stock) <= limit && out.push({ id: `${p.id}-${v.id}`, productId: p.id, name: `${p.name} — ${v.label}`, stock: Number(v.stock) || 0 }));
    } else if (Number(p.stock) <= limit) {
      out.push({ id: p.id, productId: p.id, name: p.name, stock: Number(p.stock) || 0 });
    }
  }
  return out.sort((a, b) => a.stock - b.stock);
}

/** Resumo dos últimos `months` meses + totais por produto, pagamento e cupom. */
export function salesReport(orders, months = 12) {
  const paid = orders.filter((o) => PAID.includes(o.status) || (o.status === 'cancelado' && o.paidAt));
  const now = new Date();
  const buckets = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: `${MONTHS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, revenue: 0, orders: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  const products = new Map();
  const methods = { pix: 0, card: 0 };
  const coupons = new Map();
  let revenue = 0;
  let count = 0;

  for (const o of paid) {
    const net = netOf(o);
    const d = toDate(o.paidAt) || toDate(o.createdAt);
    if (!d || net <= 0) continue;
    const b = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (b) {
      b.revenue += net;
      b.orders += 1;
    }
    revenue += net;
    count += 1;
    if (o.payment?.method === 'pix') methods.pix += net;
    else methods.card += net;
    if (o.coupon?.code) coupons.set(o.coupon.code, (coupons.get(o.coupon.code) || 0) + 1);
    for (const i of o.items || []) {
      const k = i.name || i.id;
      const e = products.get(k) || { name: k, qty: 0, revenue: 0 };
      e.qty += Number(i.qty) || 0;
      e.revenue += (Number(i.price) || 0) * (Number(i.qty) || 0);
      products.set(k, e);
    }
  }
  const cur = buckets[buckets.length - 1];
  const prev = buckets[buckets.length - 2];
  return {
    buckets,
    revenue,
    count,
    avgTicket: count ? revenue / count : 0,
    thisMonth: cur,
    lastMonth: prev,
    growth: prev?.revenue ? ((cur.revenue - prev.revenue) / prev.revenue) * 100 : null,
    topProducts: [...products.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
    methods,
    coupons: [...coupons.entries()].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n),
    waiting: orders.filter((o) => o.status === 'aguardando_pagamento').length,
  };
}

/** Planilha (CSV) dos pedidos pagos, para abrir no Excel. */
export function ordersCsv(orders) {
  const rows = [['Pedido', 'Data', 'Cliente', 'E-mail', 'Cidade/UF', 'Itens', 'Forma de pagamento', 'Cupom', 'Frete', 'Total', 'Reembolsado', 'Situação']];
  for (const o of orders.filter((x) => PAID.includes(x.status) || x.paidAt)) {
    const d = toDate(o.paidAt) || toDate(o.createdAt);
    rows.push([
      o.id.slice(0, 8).toUpperCase(),
      d ? d.toLocaleDateString('pt-BR') : '',
      o.customer?.name || '',
      o.customer?.email || '',
      [o.address?.city, o.address?.state].filter(Boolean).join('/'),
      (o.items || []).map((i) => `${i.qty}x ${i.name}`).join(' | '),
      o.payment?.method === 'pix' ? 'Pix' : o.payment?.method === 'card' ? 'Cartão' : '',
      o.coupon?.code || '',
      String(o.shipping ?? '').replace('.', ','),
      String(o.total ?? '').replace('.', ','),
      String(o.payment?.refundedAmount ?? '').replace('.', ','),
      o.status,
    ]);
  }
  // Ponto e vírgula + BOM: o Excel em português abre certinho.
  return `﻿${rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')}`;
}
