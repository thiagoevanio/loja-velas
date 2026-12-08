// Produtos de demonstração — aparecem só enquanto o Firebase não estiver configurado.
export const DEMO_PRODUCTS = [
  {
    id: 'demo-ambar',
    name: 'Âmbar & Baunilha',
    collection: 'Assinatura',
    price: 129,
    size: '220 g',
    burnTime: '50 h',
    color: '#F2B544',
    notes: { top: 'Bergamota', heart: 'Âmbar dourado', base: 'Baunilha de Madagascar' },
    description:
      'Calorosa e envolvente. Um abraço de âmbar resinoso com a doçura cremosa da baunilha, para noites lentas e luz baixa.',
    featured: true,
  },
  {
    id: 'demo-figo',
    name: 'Figo & Cedro',
    collection: 'Jardim',
    price: 139,
    size: '220 g',
    burnTime: '50 h',
    color: '#8FB07A',
    notes: { top: 'Folha de figo', heart: 'Leite de figo', base: 'Cedro do Atlas' },
    description: 'Verde, lactônica e amadeirada. A sombra de uma figueira no fim da tarde de verão.',
    featured: true,
  },
  {
    id: 'demo-laranjeira',
    name: 'Flor de Laranjeira',
    collection: 'Jardim',
    price: 119,
    size: '220 g',
    burnTime: '48 h',
    color: '#F7B79A',
    notes: { top: 'Neroli', heart: 'Flor de laranjeira', base: 'Almíscar branco' },
    description: 'Luminosa e delicada. Pétalas brancas, frescor cítrico e um fundo limpo de almíscar.',
    featured: true,
  },
  {
    id: 'demo-tabaco',
    name: 'Madeira & Tabaco',
    collection: 'Noir',
    price: 149,
    size: '220 g',
    burnTime: '52 h',
    color: '#9A5B3C',
    notes: { top: 'Pimenta rosa', heart: 'Folha de tabaco', base: 'Sândalo e couro' },
    description: 'Profunda e sofisticada. Uma biblioteca antiga, poltrona de couro e lareira acesa.',
    featured: false,
  },
  {
    id: 'demo-lavanda',
    name: 'Lavanda Provençal',
    collection: 'Ritual',
    price: 119,
    size: '220 g',
    burnTime: '48 h',
    color: '#B9A7EA',
    notes: { top: 'Lavanda', heart: 'Sálvia esclareia', base: 'Fava tonka' },
    description: 'Calma e herbal. Campos de lavanda ao entardecer, para desacelerar antes de dormir.',
    featured: false,
  },
  {
    id: 'demo-cha',
    name: 'Chá Branco',
    collection: 'Ritual',
    price: 125,
    size: '220 g',
    burnTime: '50 h',
    color: '#CFE3DC',
    notes: { top: 'Chá branco', heart: 'Jasmim', base: 'Madeira clara' },
    description: 'Serena e minimalista. A pureza de uma xícara de chá branco num spa silencioso.',
    featured: false,
  },
].map((p) => ({ ...p, images: [], video: null, stock: 10, active: true }));

// Texto original da página do atelier (usado até o dono editar no painel).
export const ABOUT_DEFAULTS = {
  aboutTitle: 'Um atelier pequeno,\nde propósito.',
  aboutText: [
    'Tudo começou com o desejo de criar velas que fossem mais do que objetos de decoração: pequenos rituais de pausa, capazes de transformar a atmosfera de um ambiente.',
    'Trabalhamos com cera vegetal de soja e coco, que queima de forma limpa e uniforme, pavios de algodão sem chumbo e fragrâncias finas desenvolvidas com casas de perfumaria. Cada lote é pequeno, derramado à mão e curado por no mínimo 14 dias antes de chegar até você.',
    'O resultado são velas com perfume presente do primeiro ao último centímetro, em potes de vidro reutilizáveis.',
  ].join('\n\n'),
};

export const DEMO_SETTINGS = {
  heroTitle: 'Velas que mudam\no clima da casa.',
  heroSubtitle:
    'Cera vegetal, pavio de algodão e perfume de verdade. Cada vela é derramada à mão no nosso atelier.',
  heroMedia: null,
};

// ---------------------------------------------------------------
// Pedidos e conversas de exemplo, para conhecer o painel do dono
// antes de ligar o Firebase. Pessoas e endereços são fictícios.
// ---------------------------------------------------------------
const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);

export const DEMO_ORDERS = [
  {
    id: 'demo7f3a91c2',
    uid: 'demo-mariana',
    customer: { name: 'Mariana Costa', email: 'mariana@exemplo.com', phone: '(41) 90000-0001' },
    address: {
      cep: '80000-000',
      street: 'Rua das Acácias',
      number: '128',
      complement: 'Apto 42',
      neighborhood: 'Jardim das Flores',
      city: 'Curitiba',
      state: 'PR',
    },
    items: [
      { id: 'demo-ambar', name: 'Âmbar & Baunilha', price: 129, qty: 2, image: '' },
      { id: 'demo-figo', name: 'Figo & Cedro', price: 139, qty: 1, image: '' },
    ],
    subtotal: 397,
    shipping: null,
    total: 397,
    note: 'É presente de aniversário. Se puder, embalar para presente e incluir um cartão: "Feliz aniversário, mãe!"',
    status: 'pago',
    createdAt: hoursAgo(3),
  },
  {
    id: 'demo2b84e0d7',
    uid: 'demo-rafael',
    customer: { name: 'Rafael Almeida', email: 'rafael@exemplo.com', phone: '(11) 90000-0002' },
    address: {
      cep: '01000-000',
      street: 'Avenida Central',
      number: '2040',
      complement: '',
      neighborhood: 'Centro',
      city: 'São Paulo',
      state: 'SP',
    },
    items: [{ id: 'demo-tabaco', name: 'Madeira & Tabaco', price: 149, qty: 1, image: '' }],
    subtotal: 149,
    shipping: null,
    total: 149,
    note: '',
    status: 'aguardando_pagamento',
    createdAt: hoursAgo(20),
  },
  {
    id: 'demo9c61f5a3',
    uid: 'demo-juliana',
    customer: { name: 'Juliana Prado', email: 'juliana@exemplo.com', phone: '(31) 90000-0003' },
    address: {
      cep: '30000-000',
      street: 'Rua do Mercado',
      number: '57',
      complement: 'Casa 2',
      neighborhood: 'Santa Tereza',
      city: 'Belo Horizonte',
      state: 'MG',
    },
    items: [
      { id: 'demo-lavanda', name: 'Lavanda Provençal', price: 119, qty: 1, image: '' },
      { id: 'demo-cha', name: 'Chá Branco', price: 125, qty: 1, image: '' },
      { id: 'demo-laranjeira', name: 'Flor de Laranjeira', price: 119, qty: 2, image: '' },
    ],
    subtotal: 482,
    shipping: null,
    total: 482,
    note: 'Deixar na portaria se eu não estiver.',
    status: 'enviado',
    createdAt: hoursAgo(74),
  },
];

export const DEMO_CONVERSATIONS = [
  {
    id: 'demo-mariana',
    name: 'Mariana Costa',
    email: 'mariana@exemplo.com',
    photoURL: '',
    lastMessage: 'Perfeito, obrigada! Já fiz o pedido.',
    lastFrom: 'cliente',
    updatedAt: hoursAgo(2),
    unreadByAdmin: true,
  },
  {
    id: 'demo-rafael',
    name: 'Rafael Almeida',
    email: 'rafael@exemplo.com',
    photoURL: '',
    lastMessage: 'Fazemos sim. A partir de 20 unidades o rótulo pode levar a sua marca.',
    lastFrom: 'loja',
    updatedAt: hoursAgo(26),
    unreadByAdmin: false,
  },
];

export const DEMO_MESSAGES = {
  'demo-mariana': [
    { id: 'm1', from: 'cliente', text: 'Oi! Vocês embalam para presente?', createdAt: hoursAgo(4) },
    { id: 'm2', from: 'loja', text: 'Oi, Mariana! Embalamos sim, sem custo. É só avisar nas observações do pedido.', createdAt: hoursAgo(3.5) },
    { id: 'm3', from: 'cliente', text: 'Perfeito, obrigada! Já fiz o pedido.', createdAt: hoursAgo(2) },
  ],
  'demo-rafael': [
    { id: 'm1', from: 'cliente', text: 'Boa tarde. Vocês fazem velas para brinde de empresa?', createdAt: hoursAgo(28) },
    { id: 'm2', from: 'loja', text: 'Fazemos sim. A partir de 20 unidades o rótulo pode levar a sua marca.', createdAt: hoursAgo(26) },
  ],
};
