# Aroma Suave — Loja de velas artesanais

Site em React + Firebase: vitrine, login com Google, cadastro com endereço, sacola, pedidos,
mensagens com o atelier e painel do dono (produtos, fotos, vídeos, pedidos e respostas).

> O nome da loja é "Aroma Suave". Para trocar, edite em `src/config.js`, `index.html`,
> `src/components/Header.jsx`, `Footer.jsx`, `CandleArt.jsx` e `src/pages/admin/AdminLayout.jsx`.
> Em `src/config.js` ficam também o e-mail, o Instagram e o WhatsApp da loja.

## Rodar no seu computador

Dê dois cliques em **`iniciar-site.bat`**. Ou, pelo terminal:

```bash
npm install
npm run dev
```

Abra http://localhost:5173. Sem o Firebase configurado, o site roda em **modo demonstração**:
mostra velas de exemplo, o login com Google fica desligado e o painel do dono abre com pedidos
e mensagens fictícios (link "Ver o painel do dono" na barra preta do rodapé). Nada é salvo.

---

## Configurar o Firebase (uma vez só)

1. Acesse https://console.firebase.google.com e clique em **Adicionar projeto**.
2. **Authentication** → Começar → aba *Método de login* → ative **Google**.
3. **Firestore Database** → Criar banco de dados → modo **produção** → região `southamerica-east1` (São Paulo).
4. **Storage** → Começar. (O Firebase exige o plano **Blaze** para o Storage. Ele tem cota gratuita
   generosa — você só paga se passar dela — mas pede um cartão cadastrado. Configure um alerta de orçamento.)
5. **Configurações do projeto** (engrenagem) → *Seus apps* → ícone **Web `</>`** → registre o app →
   copie os valores do `firebaseConfig`.
6. Na pasta do site, copie `.env.example` para **`.env.local`** e cole os valores. Em
   `VITE_ADMIN_EMAILS`, coloque o seu Gmail (o dono da loja).
7. Abra `firestore.rules` e `storage.rules` e troque `seuemail@gmail.com` pelo **mesmo** Gmail.
8. Publique as regras: copie o conteúdo de cada arquivo para Firestore → *Regras* e Storage → *Regras*
   no console e clique em **Publicar** (ou use `firebase deploy --only firestore:rules,storage`).
9. Reinicie `npm run dev`. Entre com o seu Gmail → menu da conta → **Painel da loja**.

## Painel do dono (`/admin`)

**Como entrar:** não existe senha separada. O dono entra com o mesmo botão "Continuar com Google";
o painel só abre para o Gmail cadastrado em `VITE_ADMIN_EMAILS` (e nas regras do Firebase).
Abra `seusite.com/admin` ou, já logado, o menu da conta → **Painel da loja**.
Qualquer outra conta vê o aviso "essa conta não tem acesso ao painel".

- **Produtos**: cadastrar/editar velas, preço, estoque, notas olfativas, várias fotos (a 1ª é a capa) e um vídeo.
- **Pedidos**: ver cliente, endereço e itens; mudar status (pago, em preparo, enviado…).
  O botão **Ficha** abre a folha do pedido para imprimir (A4): em cima, a ficha com cliente,
  endereço, itens e observação (vai dentro da caixa); embaixo, a **etiqueta de envio** com
  destinatário e remetente, para recortar e colar no pacote. Dá para esconder os preços (presente),
  copiar o endereço e salvar em PDF pela própria janela de impressão.
  O remetente é preenchido uma vez, na tela da ficha, e fica guardado só para o admin.
- **Mensagens**: conversas em tempo real com cada cliente; responda direto por lá.
- **Página inicial**: título, subtítulo e foto/vídeo de capa.

## Publicar na internet (Firebase Hosting)

```bash
npm install -g firebase-tools
firebase login
firebase use --add
npm run build
firebase deploy
```

Depois, em Authentication → Configurações → **Domínios autorizados**, adicione seu domínio próprio (se tiver).

## Próximas etapas

- [ ] Pagamento com **Mercado Pago** (Pix, cartão, boleto) — precisa de uma Cloud Function para
      recalcular o total no servidor e receber a confirmação de pagamento (webhook).
- [ ] Cálculo de frete (Correios / Melhor Envio).
- [ ] E-mail automático de confirmação de pedido.
