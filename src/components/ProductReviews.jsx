import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFirebaseReady } from '../firebase';
import { removeReview, reviewErrorMessage, submitReview, useMyPurchases, useMyReviews, useProductReviews } from '../lib/reviews';
import { Stars, StarPicker } from './Stars';

const dateBR = (ts) => (ts?.seconds ? new Date(ts.seconds * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

/** Formulário de avaliação (novo ou edição). */
export function ReviewForm({ productId, existing, onDone, compact = false }) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [text, setText] = useState(existing?.text || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const send = async (e) => {
    e.preventDefault();
    if (!rating) return setMsg('Escolha de 1 a 5 estrelas.');
    setBusy(true);
    setMsg('');
    try {
      const r = await submitReview({ productId, rating, text });
      setMsg(r.edited ? 'Avaliação atualizada. Obrigado!' : 'Obrigado pela avaliação!');
      onDone?.();
    } catch (err) {
      setMsg(reviewErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`review-form ${compact ? 'compact' : ''}`} onSubmit={send}>
      <StarPicker value={rating} onChange={setRating} size={compact ? 28 : 34} />
      <textarea
        className="textarea"
        rows={compact ? 3 : 4}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Conte o que achou do perfume, da queima, da embalagem… (opcional)"
      />
      <div className="review-form-actions">
        <button className="btn btn-dark" disabled={busy}>{busy ? 'Enviando…' : existing ? 'Salvar avaliação' : 'Publicar avaliação'}</button>
        {msg && <span className="form-msg" role="status">{msg}</span>}
      </div>
    </form>
  );
}

/** Seção de avaliações na página da vela. */
export default function ProductReviews({ product }) {
  const { user } = useAuth();
  const { list, loading } = useProductReviews(isFirebaseReady ? product.id : null);
  const { list: mine } = useMyReviews(user?.uid);
  const { products: bought } = useMyPurchases(user?.uid);
  const [editing, setEditing] = useState(false);

  const myReview = mine.find((r) => r.productId === product.id);
  const canReview = bought.some((p) => p.id === product.id);
  const count = list.length;
  const avg = count ? list.reduce((s, r) => s + r.rating, 0) / count : 0;
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: list.filter((r) => r.rating === n).length }));

  return (
    <section className="reviews section" id="avaliacoes">
      <div className="section-head">
        <h2 className="h2">Avaliações</h2>
      </div>

      <div className="reviews-grid">
        <aside className="reviews-summary">
          {count ? (
            <>
              <p className="reviews-avg">{avg.toFixed(1).replace('.', ',')}</p>
              <Stars value={Math.round(avg * 2) / 2} size={22} />
              <p className="muted small">{count} {count === 1 ? 'avaliação' : 'avaliações'} de quem comprou</p>
              <ul className="reviews-dist">
                {dist.map((d) => (
                  <li key={d.n}>
                    <span>{d.n}★</span>
                    <span className="bar"><i style={{ width: `${count ? (d.c / count) * 100 : 0}%` }} /></span>
                    <span className="muted">{d.c}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">{loading ? 'Carregando…' : 'Ainda não há avaliações. Seja a primeira pessoa a avaliar!'}</p>
          )}

          <div className="reviews-cta">
            {!user ? (
              <p className="small">Comprou esta vela? <Link to="/entrar" state={{ from: `/produto/${product.id}` }}>Entre</Link> para avaliar.</p>
            ) : myReview && !editing ? (
              <div className="small">
                <p><strong>Você já avaliou esta vela.</strong>{myReview.hidden ? ' (A loja ocultou sua avaliação.)' : ''}</p>
                <button className="link-muted" onClick={() => setEditing(true)}>Editar</button>
                {' · '}
                <button className="link-muted" onClick={() => window.confirm('Apagar sua avaliação?') && removeReview(myReview.id)}>Apagar</button>
              </div>
            ) : canReview ? (
              <>
                <p className="small"><strong>{myReview ? 'Editar sua avaliação' : 'Avalie sua compra'}</strong></p>
                <ReviewForm productId={product.id} existing={myReview} compact onDone={() => setEditing(false)} />
              </>
            ) : (
              <p className="small muted">Só quem comprou esta vela pode avaliar. A avaliação libera depois que o pagamento é aprovado.</p>
            )}
          </div>
        </aside>

        <div className="reviews-list">
          {list.map((r) => (
            <article key={r.id} className="review">
              <header>
                <span className="review-avatar">{r.photoURL ? <img src={r.photoURL} alt="" referrerPolicy="no-referrer" /> : (r.name || 'C')[0]}</span>
                <div>
                  <strong>{r.name}</strong>
                  <span className="muted small">{dateBR(r.createdAt)} · <span className="verified">✓ Compra verificada</span></span>
                </div>
                <Stars value={r.rating} size={16} />
              </header>
              {r.text && <p className="review-text">{r.text}</p>}
              {r.reply?.text && (
                <div className="review-reply">
                  <strong>Resposta da loja</strong>
                  <p>{r.reply.text}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
