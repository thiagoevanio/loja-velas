import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseReady } from '../firebase';
import { STORE } from '../config';
import { useSettings } from './data';

// Dados da loja (editáveis em Painel → Dados da loja). Ficam em settings/site.store.
export const STORE_DEFAULTS = {
  legalName: '', // nome completo ou razão social
  document: '', // CPF ou CNPJ
  address: '', // endereço completo (ou cidade/UF, se trabalhar em casa)
  email: '',
  whatsapp: '',
  instagram: '',
  hours: 'Segunda a sexta, das 9h às 18h',
  handlingDays: 2,
};

const onlyDigits = (s) => String(s || '').replace(/\D/g, '');

export function useStoreInfo() {
  const settings = useSettings();
  const s = { ...STORE_DEFAULTS, ...(settings.store || {}) };
  const wa = onlyDigits(s.whatsapp);
  const ig = instagramHandle(s.instagram);
  return {
    ...s,
    name: STORE.name,
    whatsappDigits: wa,
    whatsappUrl: wa.length >= 10 ? `https://wa.me/${wa.length <= 11 ? `55${wa}` : wa}` : '',
    whatsappLabel: formatPhone(wa),
    instagramHandle: ig,
    instagramUrl: ig ? `https://instagram.com/${ig}` : '',
    documentLabel: onlyDigits(s.document).length === 14 ? 'CNPJ' : 'CPF',
    complete: Boolean(s.legalName && validDocument(s.document) && s.address && s.email),
  };
}

/** "@aromasuave", "instagram.com/aromasuave/" -> "aromasuave" */
export function instagramHandle(v) {
  const t = String(v || '').trim();
  if (!t) return '';
  const m = t.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  const h = (m ? m[1] : t).replace(/^@/, '').replace(/\/.*$/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : '';
}

export function formatPhone(d) {
  const n = onlyDigits(d).replace(/^55(?=\d{10,11}$)/, '');
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return n;
}

export function maskDocument(v) {
  const d = onlyDigits(v).slice(0, 14);
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}

export function validDocument(v) {
  const d = onlyDigits(v);
  if (d.length === 11) {
    if (/^(\d)\1{10}$/.test(d)) return false;
    const dv = (len) => {
      let s = 0;
      for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
      const r = (s * 10) % 11;
      return r === 10 ? 0 : r;
    };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  }
  if (d.length === 14) {
    if (/^(\d)\1{13}$/.test(d)) return false;
    const calc = (len) => {
      const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const s = w.reduce((acc, wt, i) => acc + Number(d[i]) * wt, 0);
      const r = s % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
  }
  return false;
}

/* ---------------- Políticas ---------------- */

export const POLICIES = [
  { slug: 'trocas-e-devolucoes', key: 'trocas', title: 'Trocas e devoluções' },
  { slug: 'envio-e-prazos', key: 'envio', title: 'Envio e prazos' },
  { slug: 'privacidade', key: 'privacidade', title: 'Política de privacidade' },
  { slug: 'termos-de-uso', key: 'termos', title: 'Termos de uso' },
];

/** Textos editados no painel (settings/policies). Vazio = usa o modelo. */
export function usePolicyTexts() {
  const [texts, setTexts] = useState({});
  useEffect(() => {
    if (!isFirebaseReady) return undefined;
    return onSnapshot(doc(db, 'settings', 'policies'), (d) => setTexts(d.data() || {}), () => {});
  }, []);
  return texts;
}

/** Troca {{email}}, {{whatsapp}}… pelos dados da loja. */
export function fillPlaceholders(text, info) {
  const map = {
    loja: info.name,
    nome: info.legalName || info.name,
    documento: info.document ? `${info.documentLabel} ${info.document}` : '',
    endereco: info.address,
    email: info.email,
    whatsapp: info.whatsappLabel,
    horario: info.hours,
    prazo_preparo: `${info.handlingDays} ${Number(info.handlingDays) === 1 ? 'dia útil' : 'dias úteis'}`,
    site: typeof window !== 'undefined' ? window.location.host : '',
  };
  return String(text || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, k) => (k in map ? map[k] || '' : all));
}

const contato = `**Contato:** pelo chat do site (menu Contato){{#email}}, pelo e-mail {{email}}{{/email}}{{#whatsapp}} ou pelo WhatsApp {{whatsapp}}{{/whatsapp}}. Atendimento: {{horario}}.`;

/** Modelos (o dono pode editar tudo no painel). Formato: "## Título", "- item", "**negrito**". */
export const POLICY_TEMPLATES = {
  trocas: `Queremos que você ame sua vela. Se algo não sair como esperado, veja abaixo como resolver.

## Direito de arrependimento (7 dias)
Pelo Código de Defesa do Consumidor (art. 49), você pode desistir da compra em até **7 dias corridos após receber o pedido**, sem precisar explicar o motivo.
- Avise a gente dentro do prazo pelos canais de contato abaixo, informando o número do pedido.
- A vela precisa estar sem uso, na embalagem original.
- Nós informamos como enviar de volta. **O frete da devolução é por nossa conta.**
- Assim que recebermos e conferirmos o produto, devolvemos **o valor total pago, inclusive o frete**, pela mesma forma de pagamento (Pix ou estorno no cartão). No cartão, o estorno aparece em até 2 faturas, conforme o banco.

## Produto com defeito ou avariado no transporte
Se a vela chegar quebrada, derretida, vazando ou diferente do que você comprou:
- Fale com a gente em até **7 dias após o recebimento**, de preferência com fotos da embalagem e do produto.
- Você escolhe: **troca por outra igual**, **outro produto de mesmo valor** ou **devolução do dinheiro**.
- Todos os custos de envio ficam por nossa conta.
- Para defeitos que só aparecem com o uso (ex.: pavio que não acende direito), você pode reclamar em até **30 dias** depois de perceber o problema, conforme o Código de Defesa do Consumidor (art. 26).

## Quando não cabe troca
- Velas já acesas ou usadas, exceto em caso de defeito.
- Danos causados por mau uso (ex.: vela deixada perto de fonte de calor ou queimada por mais de 4 horas seguidas).
- Pequenas variações de cor, textura da cera ou formato são naturais em produtos feitos à mão e não são defeito.

## Pedido cancelado antes do envio
Se o pedido ainda não foi postado, é só pedir o cancelamento pelo chat. Devolvemos 100% do valor.

${contato}`,

  envio: `## Prazo de preparo
Cada vela é feita e embalada à mão. Depois que o pagamento é aprovado, preparamos o pedido em até **{{prazo_preparo}}** e então postamos.

## Formas de envio e valor do frete
O valor e o prazo do frete aparecem **antes de você pagar**, calculados pelo seu CEP na página da vela e na finalização da compra. Trabalhamos com Correios (PAC e SEDEX) e transportadoras parceiras.
- O prazo mostrado já soma o tempo de preparo e o tempo da transportadora.
- O prazo conta em **dias úteis** a partir da aprovação do pagamento.
- Pix é aprovado na hora. Cartão costuma ser aprovado em minutos, mas pode passar por análise.

## Acompanhar o pedido
Em **Meus pedidos** você vê cada etapa: pagamento aprovado, em preparo, enviado e entregue. Quando postarmos, você recebe o **código de rastreio** por mensagem no site.

## Endereço e recebimento
- Confira seu endereço antes de pagar. Se precisar corrigir, fale com a gente **antes do envio**.
- Se o pedido voltar por endereço incorreto ou ausência na entrega, combinamos o reenvio; o novo frete pode ser cobrado.
- Se o pacote chegar violado ou amassado, você pode recusar o recebimento ou fotografar a embalagem e nos avisar em até 7 dias.

## Atrasos
Atrasos da transportadora acontecem, principalmente em feriados. Se o prazo passar, fale com a gente que acompanhamos junto com a transportadora.

${contato}`,

  privacidade: `Esta política explica quais dados pessoais coletamos, para que usamos e quais são os seus direitos, conforme a **Lei Geral de Proteção de Dados (LGPD – Lei 13.709/2018)**.

## Quem somos
Responsável pelos dados: **{{nome}}**{{#documento}}, {{documento}}{{/documento}}{{#endereco}}, {{endereco}}{{/endereco}}.

## Quais dados coletamos
- **Conta:** nome, e-mail e foto do perfil, quando você entra com Google ou com e-mail e senha.
- **Cadastro e entrega:** telefone e endereço completo.
- **Pedidos:** produtos comprados, valores, forma de pagamento e situação do pedido.
- **Pagamento e envio:** CPF do pagador, exigido pelo Mercado Pago e pela declaração de conteúdo da etiqueta dos Correios. O CPF fica guardado em área restrita, que só a loja acessa. **Os dados do cartão são digitados direto no Mercado Pago e nunca passam pelos nossos servidores** — guardamos apenas a bandeira e o número de parcelas.
- **Mensagens e avaliações** que você envia pelo site.

## Para que usamos
- Processar o pagamento, preparar e entregar seu pedido (execução de contrato).
- Calcular o frete pelo seu CEP.
- Falar com você sobre o pedido e responder suas mensagens.
- Emitir documentos e cumprir obrigações legais e fiscais.
- Prevenir fraudes e manter o site seguro (legítimo interesse).

**Não vendemos nem alugamos seus dados.**

## Com quem compartilhamos
Só com quem precisamos para concluir a compra:
- **Mercado Pago**, para processar o pagamento;
- **Correios, transportadoras e Melhor Envio**, para calcular o frete e entregar;
- **Google Firebase**, onde o site e os dados ficam hospedados com segurança.

## Avaliações
Nas avaliações públicas mostramos apenas seu primeiro nome e a inicial do sobrenome.

## Cookies e armazenamento
Usamos o armazenamento necessário para manter você conectado, guardar sua sacola e seus favoritos e o app funcionar. **Só se você aceitar** no aviso de cookies, usamos também o **Google Analytics** para contar visitas e entender quais páginas são mais vistas (sem identificar você pelo nome). Você pode recusar sem perder nenhuma função do site. Não usamos cookies de publicidade.

## Por quanto tempo guardamos
Enquanto sua conta estiver ativa e pelo tempo exigido por lei para pedidos e obrigações fiscais (em geral, 5 anos).

## Seus direitos
Você pode pedir a qualquer momento: confirmação e **acesso** aos seus dados, **correção**, **exclusão** da conta, informação sobre compartilhamento e revogação de consentimento. Você também pode corrigir seus dados em **Meus dados**. Para os outros pedidos, fale com a gente:

${contato}`,

  termos: `Ao usar este site e fazer uma compra, você concorda com estes termos.

## Sobre a loja
Este site é operado por **{{nome}}**{{#documento}}, {{documento}}{{/documento}}{{#endereco}}, com endereço em {{endereco}}{{/endereco}}.

## Conta
- Para comprar é preciso criar uma conta e informar dados verdadeiros de entrega.
- Você é responsável por manter o acesso à sua conta seguro.

## Produtos e preços
- As velas são artesanais: cor, textura e acabamento podem variar um pouco em relação às fotos.
- Preços e promoções podem mudar sem aviso, mas **vale o preço mostrado no momento do pagamento**.
- O estoque só é reservado quando o pagamento é aprovado.
- Se houver erro evidente de preço ou falta de estoque, avisamos e devolvemos 100% do valor pago.

## Pagamento
Pagamentos são processados pelo **Mercado Pago**, por Pix ou cartão de crédito. O pedido é confirmado depois que o pagamento é aprovado.

## Entrega, trocas e devoluções
Seguem as páginas **Envio e prazos** e **Trocas e devoluções**, que fazem parte destes termos.

## Uso seguro das velas
Nunca deixe uma vela acesa sem supervisão, longe de crianças, animais, cortinas e materiais inflamáveis. Queime por no máximo 4 horas seguidas e apague quando restar cerca de 1 cm de cera.

## Avaliações e mensagens
Só quem comprou pode avaliar. Podemos ocultar avaliações ou mensagens com ofensas, dados pessoais, propaganda ou conteúdo que não tenha relação com o produto.

## Propriedade intelectual
Fotos, textos, marca e identidade visual da loja não podem ser copiados sem autorização.

## Contato e foro
Dúvidas e reclamações: fale com a gente pelos canais abaixo. Estes termos seguem as leis brasileiras, incluindo o Código de Defesa do Consumidor; fica eleito o foro do domicílio do consumidor.

${contato}`,
};

/** Resolve blocos opcionais {{#campo}}…{{/campo}} (somem se o campo estiver vazio). */
export function resolveOptional(text, info) {
  const has = {
    email: Boolean(info.email),
    whatsapp: Boolean(info.whatsappLabel),
    documento: Boolean(info.document),
    endereco: Boolean(info.address),
  };
  return String(text || '').replace(/\{\{#([a-z_]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (all, k, inner) => (has[k] ? inner : ''));
}

export function policyText(key, texts, info) {
  const custom = texts?.[key]?.body;
  const raw = custom && custom.trim() ? custom : POLICY_TEMPLATES[key];
  return fillPlaceholders(resolveOptional(raw, info), info);
}
