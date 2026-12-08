import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { removeReview, useMyPurchases, useMyReviews } from '../lib/reviews';
import { ReviewForm } from '../components/ProductReviews';
import { Stars } from '../components/Stars';
import CandleArt from '../components/CandleArt';

/** Perfil → Minhas avaliações: velas compradas para avaliar e avaliações já feitas. */
export default function MyReviews() {
  const { user } = useAuth();
  const { products, loading } = useMyPurchases(user?.uid);
  const { list: mine } = useMyReviews(user?.uid);
  const [open, setOpen] = useState(null);

  const byProduct = new Map(mine.map((r) => [r.productId, r]));
  const pending = products.filter((p) => !byProduct.has(p.id));
  const done = products.filter((p) => byProduct.has(p.id));

  return (
    <div className="container page narrow-page">
      <header className="page-head">
        <h1 className="h1">Minhas avaliações</h1>
        <p className="lead">Conte o que achou das velas que você comprou. Sua opinião ajuda outras pessoas a escolher.</p>
      </header>

      {loading ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : !products.length ? (
        <div className="panel center">
          <p className="serif-lg">Você ainda não tem compras para avaliar.</p>
          <p className="muted">A avaliação libera depois que o pagamento do pedido é aprovado.</p>
          <Link to="/loja" className="btn btn-dark">Ver velas</Link>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <section className="myrev-section">
              <h2 className="h3">Para avaliar ({pending.length})</h2>
              {pending.map((p) => (
                <div key={p.id} className="myrev panel">
                  <ProductLine p={p} />
                  {open === p.id ? (
                    <ReviewForm productId={p.id} compact onDone={() => setOpen(null)} />
                  ) : (
                    <button className="btn btn-dark btn-sm" onClick={() => setOpen(p.id)}>Avaliar</button>
                  )}
                </div>
              ))}
            </section>
          )}

          {done.length > 0 && (
            <section className="myrev-section">
              <h2 className="h3">Já avaliadas ({done.length})</h2>
              {done.map((p) => {
                const r = byProduct.get(p.id);
                return (
                  <div key={p.id} className="myrev panel">
                    <ProductLine p={p}>
                      <Stars value={r.rating} size={16} />
                      {r.hidden && <span className="status status-cancelado">Ocultada pela loja</span>}
                    </ProductLine>
                    {open === p.id ? (
                      <ReviewForm productId={p.id} existing={r} compact onDone={() => setOpen(null)} />
                    ) : (
                      <>
                        {r.text && <p className="review-text">{r.text}</p>}
                        {r.reply?.text && <div className="review-reply"><strong>Resposta da loja</strong><p>{r.reply.text}</p></div>}
                        <div className="myrev-actions">
                          <button className="link-muted" onClick={() => setOpen(p.id)}>Editar</button>
                          <button className="link-muted" onClick={() => window.confirm('Apagar sua avaliação?') && removeReview(r.id)}>Apagar</button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ProductLine({ p, children }) {
  return (
    <div className="myrev-product">
      <Link to={`/produto/${p.id}`} className="myrev-thumb">{p.image ? <img src={p.image} alt="" /> : <CandleArt lit={false} />}</Link>
      <div>
        <Link to={`/produto/${p.id}`}><strong>{p.name}</strong></Link>
        <div className="myrev-meta">{children}</div>
      </div>
    </div>
  );
}
