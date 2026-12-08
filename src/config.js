// Informações gerais da loja — edite à vontade.
export const STORE = {
  name: 'Aroma Suave',
  tagline: 'Velas artesanais aromatizadas',
  city: 'Feito à mão no Brasil',
  instagram: 'https://instagram.com/',
  whatsapp: '', // ex.: '5511999999999'
  email: 'contato@seudominio.com.br',
};

// E-mails do(s) administrador(es). Vem do arquivo .env.local (VITE_ADMIN_EMAILS).
// IMPORTANTE: use os MESMOS e-mails em firestore.rules e storage.rules.
export const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// IDs de usuário (UID) que também são administradores.
// IMPORTANTE: use os MESMOS IDs em firestore.rules, storage.rules e functions/index.js.
export const ADMIN_UIDS = ['S83R6xfPfEe3GpG3sliqUBBMyKl2'];

export const ORDER_STATUS = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  em_preparo: 'Em preparo',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};
