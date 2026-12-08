import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useOrder } from '../../lib/orders';
import { saveSender, useSender } from '../../lib/sender';
import { ORDER_STATUS, STORE } from '../../config';
import { addressLines, maskCep, money, orderNumber, shortDate } from '../../lib/format';
import { Icon } from '../../components/Icon';
import { paymentLabel } from '../../lib/payments';

/**
 * Ficha do pedido + etiqueta de envio, prontas para imprimir em A4.
 * À esquerda ficam os controles (não saem no papel); à direita, a folha.
 */
export default function OrderSlip() {
  const { id } = useParams();
  const { order, loading } = useOrder(id);
  const saved = useSender();

  const [sender, setSender] = useState(null); // o que está digitado
  const [baseline, setBaseline] = useState(null); // o que está salvo
  const [showLabel, setShowLabel] = useState(true);
  const [showPrices, setShowPrices] = useState(true);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (saved && !sender) {
      setSender(saved);
      setBaseline(saved);
    }
  }, [saved, sender]);

  // O navegador usa o título da página como nome do arquivo em "Salvar como PDF".
  const number = orderNumber(order?.id);
  const customerName = order?.customer?.name || '';
  useEffect(() => {
    if (!number) return;
    const previous = document.title;
    document.title = `Pedido ${number} - ${customerName}`;
    return () => {
      document.title = previous;
    };
  }, [number, customerName]);

  if (loading || !sender) return <div className="page-loading"><span className="spinner" /></div>;

  if (!order)
    return (
      <div className="container page center">
        <h1 className="h1">Pedido não encontrado</h1>
        <Link to="/admin/pedidos" className="btn btn-outline">Voltar aos pedidos</Link>
      </div>
    );

  const { customer = {}, items = [] } = order;
  const lines = addressLines(order.address);
  const dirty = JSON.stringify(sender) !== JSON.stringify(baseline);
  const senderFilled = Boolean(sender.address.trim() && sender.city.trim() && sender.cep.trim());
  const setField = (k) => (e) => setSender((s) => ({ ...s, [k]: k === 'cep' ? maskCep(e.target.value) : e.target.value }));

  const persist = async () => {
    try {
      await saveSender(sender);
      setBaseline(sender);
      setFeedback('Remetente salvo. Ele será usado nas próximas etiquetas.');
    } catch {
      setFeedback('Não foi possível salvar o remetente. Tente de novo.');
    }
  };

  const print = () => {
    if (dirty) persist();
    window.print();
  };

  const copyAddress = async () => {
    const text = [customer.name, ...lines, customer.phone].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('Endereço copiado.');
    } catch {
      setFeedback('Não foi possível copiar. Selecione o endereço na ficha e copie manualmente.');
    }
  };

  return (
    <div className="slip-page">
      <aside className="slip-controls no-print">
        <Link to="/admin/pedidos" className="link-back"><Icon name="back" size={16} /> Pedidos</Link>

        <div>
          <h1 className="h3">Ficha do pedido nº {number}</h1>
          <p className="muted small">{customer.name} · {money(order.total)}</p>
        </div>

        <button className="btn btn-dark btn-block" onClick={print}><Icon name="print" size={18} /> Imprimir</button>
        <button className="btn btn-ghost btn-block" onClick={copyAddress}><Icon name="copy" size={18} /> Copiar endereço</button>
        <p className="muted small">
          Para mandar a ficha por WhatsApp ou e-mail, clique em Imprimir e escolha "Salvar como PDF" no lugar da impressora.
        </p>
        <p className="form-msg small" role="status">{feedback}</p>

        <fieldset>
          <legend>O que sai no papel</legend>
          <label className="check">
            <input type="checkbox" checked={showLabel} onChange={(e) => setShowLabel(e.target.checked)} /> Etiqueta de envio
          </label>
          <label className="check">
            <input type="checkbox" checked={showPrices} onChange={(e) => setShowPrices(e.target.checked)} /> Preços na ficha
          </label>
          <p className="muted small">Desmarque os preços quando o pedido for um presente.</p>
        </fieldset>

        <form onSubmit={(e) => { e.preventDefault(); persist(); }}>
          <fieldset>
            <legend>Remetente da etiqueta</legend>
            <label className="field"><span>Nome</span><input value={sender.name} onChange={setField('name')} /></label>
            <label className="field"><span>Endereço</span><input value={sender.address} onChange={setField('address')} placeholder="Rua, número, bairro" /></label>
            <label className="field"><span>Cidade / UF</span><input value={sender.city} onChange={setField('city')} placeholder="Curitiba / PR" /></label>
            <label className="field"><span>CEP</span><input value={sender.cep} onChange={setField('cep')} inputMode="numeric" placeholder="00000-000" /></label>
            <button className="btn btn-outline btn-sm" disabled={!dirty}>Salvar remetente</button>
          </fieldset>
        </form>
      </aside>

      <div className="slip-preview">
        <article className="sheet">
          <section>
            <header className="slip-head">
              <div className="slip-brand">
                {STORE.name}
                <small>Ficha do pedido</small>
              </div>
              <div className="slip-order">
                <strong>Pedido nº {number}</strong>
                <span>{shortDate(order.createdAt)}</span>
                <span>{ORDER_STATUS[order.status] || order.status}</span>
                {order.payment?.status === "approved" && <span>{paymentLabel(order.payment).replace("Pago · ", "")}</span>}
              </div>
            </header>

            <div className="slip-cols">
              <div>
                <h4>Cliente</h4>
                <p><strong>{customer.name}</strong></p>
                <p>{customer.phone}</p>
                <p>{customer.email}</p>
              </div>
              <div>
                <h4>Entregar em</h4>
                {lines.map((l) => <p key={l}>{l}</p>)}
              </div>
            </div>

            <table className="slip-table">
              <thead>
                <tr>
                  <th className="box"><span className="sr-only">Conferido</span></th>
                  <th>Produto</th>
                  <th className="num">Qtd.</th>
                  {showPrices && <th className="num">Unitário</th>}
                  {showPrices && <th className="num">Total</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="box"><i /></td>
                    <td>{i.name}</td>
                    <td className="num">{i.qty}</td>
                    {showPrices && <td className="num">{money(i.price)}</td>}
                    {showPrices && <td className="num">{money(i.price * i.qty)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>

            {showPrices && (
              <div className="slip-totals">
                <div><span>Subtotal</span><span>{money(order.subtotal ?? order.total)}</span></div>
                <div><span>Frete</span><span>{order.shipping != null ? money(order.shipping) : 'a combinar'}</span></div>
                <div className="grand"><span>Total</span><span>{money(order.total)}</span></div>
              </div>
            )}

            {order.gift && (
              <div className="slip-note">
                <h4>🎁 {order.gift.wrap ? 'EMBALAR PARA PRESENTE' : 'Incluir cartão'}</h4>
                {order.gift.message && <p>Mensagem do cartão: “{order.gift.message}”</p>}
              </div>
            )}
            {order.coupon?.code && <p className="small">Cupom usado: {order.coupon.code}</p>}

            {order.note && (
              <div className="slip-note">
                <h4>Observação do cliente</h4>
                <p>{order.note}</p>
              </div>
            )}

            <p className="slip-foot">
              Obrigado pela sua compra! Na primeira queima, deixe a cera derreter até as bordas do pote. Antes de acender
              de novo, apare o pavio em 5 mm.
            </p>
          </section>

          {showLabel && (
            <>
              <div className="cut"><span>recorte aqui</span></div>
              <section className="ship-label">
                <div className="ship-label-top">
                  <h4>Destinatário</h4>
                  <span>Pedido nº {number}</span>
                </div>
                <p className="ship-to-name">{customer.name}</p>
                <div className="ship-to">
                  <p>{lines[0]}</p>
                  <p>{lines[1]}</p>
                  <p className="ship-cep">{lines[2]}</p>
                  {customer.phone && <p className="ship-phone">Tel.: {customer.phone}</p>}
                </div>
                <div className={`ship-from ${senderFilled ? '' : 'no-print'}`}>
                  <h4>Remetente</h4>
                  {senderFilled ? (
                    <p>
                      <strong>{sender.name}</strong><br />
                      {sender.address}<br />
                      {sender.city} · CEP {sender.cep}
                    </p>
                  ) : (
                    <p className="muted">Preencha o remetente ao lado para ele sair na etiqueta.</p>
                  )}
                </div>
              </section>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
