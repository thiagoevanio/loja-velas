import { Link } from 'react-router-dom';
import { useProducts, useSettings } from '../../lib/data';
import { lowStockItems, netOf } from '../../lib/reports';
import { useAllOrders } from '../../lib/orders';
import { useUnreadCount } from '../../lib/chat';
import { ORDER_STATUS } from '../../config';
import { money, shortDate } from '../../lib/format';

const PAID = ['pago', 'em_preparo', 'enviado', 'entregue'];

export default function Dashboard() {
  const { products } = useProducts({ all: true });
  const orders = useAllOrders() || [];
  const unread = useUnreadCount();
  const settings = useSettings();
  const limit = settings.lowStockLimit === undefined ? 3 : Number(settings.lowStockLimit) || 0;

  const pending = orders.filter((o) => o.status === 'aguardando_pagamento').length;
  const toShip = orders.filter((o) => o.status === 'pago' || o.status === 'em_preparo').length;
  const revenue = orders.filter((o) => PAID.includes(o.status)).reduce((s, o) => s + netOf(o), 0);
  const lowStock = lowStockItems(products, limit);

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Visão geral</h1>
      </header>

      <div className="stats">
        <div className="stat"><span>Para preparar e enviar</span><strong>{toShip}</strong></div>
        <div className="stat"><span>Aguardando pagamento</span><strong>{pending}</strong></div>
        <div className="stat"><span>Mensagens não lidas</span><strong>{unread}</strong></div>
        <div className="stat"><span>Vendido (pedidos pagos)</span><strong>{money(revenue)}</strong></div>
      </div>

      <div className="admin-cols">
        <section className="panel">
          <div className="row-between"><h3 className="h3">Últimos pedidos</h3><Link to="/admin/pedidos" className="link-muted">Ver todos</Link></div>
          {orders.length ? (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td>{o.customer?.name}</td>
                      <td className="muted">{shortDate(o.createdAt)}</td>
                      <td><span className={`status status-${o.status}`}>{ORDER_STATUS[o.status]}</span></td>
                      <td className="right">{money(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">Nenhum pedido ainda.</p>}
        </section>
        <section className="panel">
          <div className="row-between"><h3 className="h3">Estoque baixo</h3><Link to="/admin/relatorios" className="link-muted">Relatórios</Link></div>
          {lowStock.length ? (
            <ul className="plain-list">
              {lowStock.map((p) => <li key={p.id} className="row-between"><span>{p.name}</span><span className={p.stock === 0 ? "status status-cancelado" : "muted"}>{p.stock === 0 ? "Esgotada" : `${p.stock} un.`}</span></li>)}
            </ul>
          ) : <p className="muted">Tudo certo com o estoque.</p>}
        </section>
      </div>
    </div>
  );
}
