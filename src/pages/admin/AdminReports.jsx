import { useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../firebase';
import { useProducts, useSettings } from '../../lib/data';
import { useAllOrders } from '../../lib/orders';
import { money } from '../../lib/format';
import { lowStockItems, ordersCsv, salesReport } from '../../lib/reports';
import { Icon } from '../../components/Icon';

/** Painel → Relatórios: vendas por mês, mais vendidas, estoque baixo e Google Analytics. */
export default function AdminReports() {
  const orders = useAllOrders() || [];
  const { products } = useProducts({ all: true });
  const settings = useSettings();
  const r = salesReport(orders, 12);
  const limit = Number(settings.lowStockLimit) >= 0 && settings.lowStockLimit !== undefined ? Number(settings.lowStockLimit) : 3;
  const low = lowStockItems(products, limit);
  const max = Math.max(1, ...r.buckets.map((b) => b.revenue));
  const methodsTotal = r.methods.pix + r.methods.card || 1;

  const download = () => {
    const blob = new Blob([ordersCsv(orders)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vendas-aroma-suave-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Relatórios</h1>
        <button className="btn btn-ghost btn-sm" onClick={download} disabled={!r.count}><Icon name="download" size={16} /> Baixar planilha de vendas</button>
      </header>

      <div className="stats">
        <div className="stat"><span>Vendido este mês</span><strong>{money(r.thisMonth.revenue)}</strong>
          {r.growth !== null && <small className={r.growth >= 0 ? 'up' : 'down'}>{r.growth >= 0 ? '▲' : '▼'} {Math.abs(r.growth).toFixed(0)}% vs. mês passado</small>}
        </div>
        <div className="stat"><span>Pedidos pagos este mês</span><strong>{r.thisMonth.orders}</strong></div>
        <div className="stat"><span>Ticket médio</span><strong>{money(r.avgTicket)}</strong></div>
        <div className="stat"><span>Total em 12 meses</span><strong>{money(r.revenue)}</strong><small>{r.count} pedidos</small></div>
      </div>

      <section className="panel">
        <h3 className="h3">Vendas por mês</h3>
        <p className="muted small">Valor recebido (já descontando reembolsos) dos pedidos pagos.</p>
        <div className="bars" role="img" aria-label="Gráfico de vendas por mês">
          {r.buckets.map((b) => (
            <div key={b.key} className="bar-col" title={`${b.label}: ${money(b.revenue)} em ${b.orders} pedidos`}>
              <span className="bar-val">{b.revenue ? money(b.revenue).replace(',00', '') : ''}</span>
              <span className="bar" style={{ height: `${Math.max(2, (b.revenue / max) * 100)}%` }} />
              <span className="bar-label">{b.label}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-cols">
        <section className="panel">
          <h3 className="h3">Mais vendidas</h3>
          {r.topProducts.length ? (
            <ol className="rank">
              {r.topProducts.map((p) => (
                <li key={p.name}><span>{p.name}</span><span className="muted">{p.qty} un. · {money(p.revenue)}</span></li>
              ))}
            </ol>
          ) : <p className="muted">Ainda sem vendas pagas.</p>}

          <h3 className="h3" style={{ marginTop: 24 }}>Formas de pagamento</h3>
          <div className="split-bar" aria-hidden="true">
            <i style={{ width: `${(r.methods.pix / methodsTotal) * 100}%` }} />
          </div>
          <p className="small">Pix: <strong>{money(r.methods.pix)}</strong> · Cartão: <strong>{money(r.methods.card)}</strong></p>

          {r.coupons.length > 0 && (
            <>
              <h3 className="h3" style={{ marginTop: 24 }}>Cupons usados</h3>
              <ul className="plain-list">{r.coupons.map((c) => <li key={c.code} className="row-between"><span>{c.code}</span><span className="muted">{c.n} {c.n === 1 ? 'pedido' : 'pedidos'}</span></li>)}</ul>
            </>
          )}
        </section>

        <div>
          <section className="panel">
            <div className="row-between">
              <h3 className="h3">Estoque baixo</h3>
              <LowStockLimit value={limit} />
            </div>
            {low.length ? (
              <ul className="plain-list">
                {low.map((i) => (
                  <li key={i.id} className="row-between">
                    <span>{i.name}</span>
                    <span className={i.stock === 0 ? 'status status-cancelado' : 'muted'}>{i.stock === 0 ? 'Esgotada' : `${i.stock} un.`}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="muted">Tudo certo: nenhuma vela com {limit} unidades ou menos.</p>}
            <Link to="/admin/produtos" className="link-muted small">Atualizar estoque em Produtos →</Link>
          </section>
          <AnalyticsCard gaId={settings.gaId || ''} />
        </div>
      </div>
    </div>
  );
}

function LowStockLimit({ value }) {
  const save = async (e) => {
    if (!isFirebaseReady) return;
    await setDoc(doc(db, 'settings', 'site'), { lowStockLimit: Math.max(0, Math.min(99, Number(e.target.value) || 0)), updatedAt: serverTimestamp() }, { merge: true });
  };
  return (
    <label className="small low-limit">
      avisar com até <select value={value} onChange={save}>{[0, 1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select> un.
    </label>
  );
}

function AnalyticsCard({ gaId }) {
  const [id, setId] = useState(gaId);
  const [msg, setMsg] = useState('');
  const valid = !id.trim() || /^G-[A-Z0-9]{4,15}$/i.test(id.trim());
  const save = async (e) => {
    e.preventDefault();
    if (!valid) return setMsg('O código começa com G- (ex.: G-AB12CD34EF).');
    if (!isFirebaseReady) return setMsg('Modo demonstração: nada é salvo.');
    await setDoc(doc(db, 'settings', 'site'), { gaId: id.trim().toUpperCase(), updatedAt: serverTimestamp() }, { merge: true });
    setMsg(id.trim() ? 'Google Analytics conectado. Os dados aparecem lá em até 24 h.' : 'Google Analytics desligado.');
  };
  return (
    <section className="panel" style={{ marginTop: 16 }}>
      <h3 className="h3">Google Analytics</h3>
      <p className="muted small">
        Mostra quantas pessoas visitam o site, de onde vêm (Instagram, Google, WhatsApp…) e quais velas mais olham. O visitante vê um aviso e só é contado se aceitar (LGPD).
      </p>
      <form className="frete-row" onSubmit={save}>
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder="G-XXXXXXXXXX" aria-label="Código do Google Analytics" />
        <button className="btn btn-dark btn-sm">Salvar</button>
      </form>
      {msg && <p className="form-msg small">{msg}</p>}
      <details className="manual-status">
        <summary>Onde pego esse código?</summary>
        <ol className="pix-steps small">
          <li>Entre em <strong>analytics.google.com</strong> com sua conta Google e clique em <strong>Começar a medir</strong>.</li>
          <li>Crie a conta e a propriedade “Aroma Suave” (fuso de Brasília, moeda Real).</li>
          <li>Em <strong>Fluxo de dados → Web</strong>, coloque o endereço do site.</li>
          <li>Copie o <strong>ID da métrica</strong> (começa com <strong>G-</strong>) e cole aqui.</li>
        </ol>
      </details>
      {gaId && <a className="link-muted small" href="https://analytics.google.com" target="_blank" rel="noreferrer">Abrir o Google Analytics →</a>}
    </section>
  );
}
