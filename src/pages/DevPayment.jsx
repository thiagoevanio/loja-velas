import PaymentForm from '../components/PaymentForm';

// Só existe no modo de desenvolvimento (npm run dev): mostra o formulário de pagamento
// sem precisar de login, para conferir o visual e os campos do cartão.
export default function DevPayment() {
  return (
    <div className="container page narrow-page">
      <h1 className="h2">Teste do formulário de pagamento</h1>
      <section className="step">
        <PaymentForm
          total={258}
          holderName="Teste Comprador"
          ensureOrder={async () => {
            throw Object.assign(new Error('Modo de teste: o pedido não é criado aqui.'), { local: true });
          }}
          onResult={() => {}}
        />
      </section>
    </div>
  );
}
