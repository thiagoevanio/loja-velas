const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (v) => brl.format(Number(v) || 0);

export function toDate(ts) {
  if (!ts) return null;
  if (ts.toDate) return ts.toDate();
  return new Date(ts);
}

export function dateTime(ts) {
  const d = toDate(ts);
  if (!d) return '';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function shortDate(ts) {
  const d = toDate(ts);
  return d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
}

export const onlyDigits = (s) => String(s || '').replace(/\D/g, '');

/** Número curto do pedido, o mesmo que o cliente vê (ex.: 7F3A91C2). */
export const orderNumber = (id) => String(id || '').slice(0, 8).toUpperCase();

/** Endereço de entrega em linhas, pronto para exibir, imprimir ou copiar. */
export function addressLines(a = {}) {
  return [
    `${a.street || ''}, ${a.number || ''}${a.complement ? ` — ${a.complement}` : ''}`,
    `${a.neighborhood || ''} — ${a.city || ''} / ${a.state || ''}`,
    `CEP ${a.cep || ''}`,
  ];
}

/** Link para abrir conversa no WhatsApp com um celular brasileiro. */
export function whatsappLink(phone) {
  const d = onlyDigits(phone);
  if (d.length < 10) return '';
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`;
}

export function maskCep(v) {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function maskPhone(v) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
}

/** Página de rastreio que funciona para Correios, Jadlog, Loggi e outras. */
export const trackingUrl = (code) => `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(String(code || '').trim())}`;
