import { useState } from 'react';
import { Link } from 'react-router-dom';
import { moderateReview, removeReview, reviewErrorMessage, useAllReviews } from '../../lib/reviews';
import { Stars } from '../../components/Stars';

const dateBR = (ts) => (ts?.seconds ? new Date(ts.seconds * 1000).toLocaleDateString('pt-BR') : '');

/** Painel → Avaliações: ver, responder, ocultar e apagar. */
export default function AdminReviews() {
  const { list, loading } = useAllReviews();
  const [filter, setFilter] = useState('todas');
  const [msg, setMsg] = useState('');

  const shown = list.filter((r) => (filter === 'ocultas' ? r.hidden : filter === 'baixas' ? r.rating <= 3 : filter === 'sem-resposta' ? !r.reply?.text && !r.hidden : true));
  const avg = list.filter((r) => !r.hidden).reduce((s, r, _, a) => s + r.rating / a.length, 0);

  const act = async (fn, ok) => {
    setMsg('');
    try {
      await fn();
      setMsg(ok);
    } catch (e) {
      setMsg(reviewErrorMessage(e));
    }
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Avaliações</h1>
        {list.length > 0 && (
          <span className="admin-rating"><Stars value={Math.round(avg * 2) / 2} size={18} /> {avg.toFixed(1).replace('.', ',')} · {list.length} no total</span>
        )}
      </header>
      <p className="muted" style={{ marginTop: -12 }}>Só clientes com pedido pago conseguem avaliar. Você pode responder, ocultar (some da loja, mas não é apagada) ou apagar.</p>

      <div className="chips" style={{ margin: '12px 0 18px' }}>
        {[['todas', 'Todas'], ['sem-resposta', 'Sem resposta'], ['baixas', '3 estrelas ou menos'], ['ocultas', 'Ocultas']].map(([k, l]) => (
          <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {msg && <p className="form-msg" role="status">{msg}</p>}

      {loading ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : !shown.length ? (
        <div className="panel center"><p className="muted">{list.length ? 'Nenhuma avaliação neste filtro.' : 'Ainda não há avaliações. Elas aparecem aqui assim que um cliente avaliar uma compra.'}</p></div>
      ) : (
        <div className="admin-reviews">
          {shown.map((r) => <ReviewRow key={r.id} r={r} act={act} />)}
        </div>
      )}
    </div>
  );
}

function ReviewRow({ r, act }) {
  const [reply, setReply] = useState(r.reply?.text || '');
  const [open, setOpen] = useState(false);
  return (
    <article className={`panel admin-review ${r.hidden ? 'is-off' : ''}`}>
      <header>
        <div>
          <Stars value={r.rating} size={16} /> <strong>{r.name}</strong>
          <span className="muted small"> · {dateBR(r.createdAt)} · <Link to={`/produto/${r.productId}`}>{r.productName || 'vela'}</Link></span>
          {r.hidden && <span className="status status-cancelado" style={{ marginLeft: 8 }}>Oculta</span>}
        </div>
        <Link to={`/admin/pedidos`} className="link-muted small">pedido #{String(r.orderId || '').slice(0, 8).toUpperCase()}</Link>
      </header>
      {r.text ? <p className="review-text">{r.text}</p> : <p className="muted small">(só deu a nota, sem comentário)</p>}

      {open ? (
        <div className="admin-reply">
          <textarea className="textarea" rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Ex.: Que bom que gostou! Obrigada pela confiança." />
          <div className="form-actions">
            <button className="btn btn-dark btn-sm" onClick={() => act(() => moderateReview(r.id, { reply }), reply.trim() ? 'Resposta publicada.' : 'Resposta removida.').then(() => setOpen(false))}>Publicar resposta</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        r.reply?.text && <div className="review-reply"><strong>Sua resposta</strong><p>{r.reply.text}</p></div>
      )}

      <div className="admin-review-actions">
        <button className="link-muted" onClick={() => setOpen((o) => !o)}>{r.reply?.text ? 'Editar resposta' : 'Responder'}</button>
        <button className="link-muted" onClick={() => act(() => moderateReview(r.id, { hidden: !r.hidden }), r.hidden ? 'Avaliação visível na loja.' : 'Avaliação ocultada.')}>
          {r.hidden ? 'Mostrar na loja' : 'Ocultar'}
        </button>
        <button className="link-muted danger" onClick={() => window.confirm('Apagar esta avaliação de vez?') && act(() => removeReview(r.id), 'Avaliação apagada.')}>Apagar</button>
      </div>
    </article>
  );
}
