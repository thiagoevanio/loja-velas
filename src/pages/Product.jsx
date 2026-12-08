import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProduct, useProducts, useSettings } from '../lib/data';
import PriceBlock from '../components/PriceBlock';
import BenefitsBar from '../components/BenefitsBar';
import ProductReviews from '../components/ProductReviews';
import { Stars } from '../components/Stars';
import { collectionLink } from '../lib/collections';
import { priceInfo } from '../lib/pricing';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';
import CandleArt from '../components/CandleArt';
import ProductCard from '../components/ProductCard';
import { Icon } from '../components/Icon';
import FreteCalc from '../components/FreteCalc';
import FavButton from '../components/FavButton';
import StockAlertButton from '../components/StockAlertButton';
import { isFirebaseReady } from '../firebase';

export default function Product() {
  const { id } = useParams();
  const { product, loading } = useProduct(id);
  const { products } = useProducts();
  const { add } = useCart();
  const settings = useSettings();
  const [qty, setQty] = useState(1);
  const [active, setActive] = useState(0);
  const [variantId, setVariantId] = useState(null);

  if (loading) return <div className="page-loading"><span className="spinner" /></div>;
  if (!product)
    return (
      <div className="container page center">
        <h1 className="h1">Vela não encontrada</h1>
        <Link to="/loja" className="btn btn-outline">Voltar à loja</Link>
      </div>
    );

  const media = [...(product.images || []).map((i) => ({ type: 'image', ...i })), ...(product.video?.url ? [{ type: 'video', ...product.video }] : [])];
  const current = media[active];
  // Tamanhos (200 g, 400 g…): começa no primeiro com estoque.
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const selected = variants.find((v) => v.id === variantId) || variants.find((v) => Number(v.stock) > 0) || variants[0] || null;
  const view = selected ? { ...product, price: selected.price, compareAtPrice: selected.compareAtPrice || null, stock: selected.stock, variants: [] } : product;
  const soldOut = Number(view.stock) <= 0;
  // Primeiro velas da mesma coleção, depois as outras.
  const others = products.filter((p) => p.id !== product.id);
  const related = [...others.filter((p) => product.collection && p.collection === product.collection), ...others.filter((p) => !product.collection || p.collection !== product.collection)].slice(0, 4);

  return (
    <div className="container page">
      <Link to="/loja" className="link-back"><Icon name="back" size={16} /> Voltar à loja</Link>

      <div className="pdp">
        <div className="pdp-gallery">
          <div className="pdp-main">
            {!current ? (
              <CandleArt color={product.color} label={product.name} />
            ) : current.type === 'video' ? (
              <video src={current.url} controls autoPlay muted loop playsInline />
            ) : (
              <img src={current.url} alt={product.name} />
            )}
          </div>
          {media.length > 1 && (
            <div className="pdp-thumbs">
              {media.map((m, i) => (
                <button key={m.url} className={i === active ? 'active' : ''} onClick={() => setActive(i)}>
                  {m.type === 'video' ? <span className="thumb-video">▶</span> : <img src={m.url} alt="" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          {product.collection && <Link to={collectionLink(product.collection)} className="eyebrow eyebrow-link">Coleção {product.collection}</Link>}
          <div className="pdp-title">
            <h1 className="h1">{product.name}</h1>
            <FavButton productId={product.id} className="pdp-fav" />
          </div>
          {Number(product.ratingCount) > 0 && (
            <a href="#avaliacoes" className="pdp-rating">
              <Stars value={Math.round(product.ratingAvg * 2) / 2} size={18} />
              <span>{String(product.ratingAvg).replace('.', ',')} · {product.ratingCount} {product.ratingCount === 1 ? 'avaliação' : 'avaliações'}</span>
            </a>
          )}
          <div className="pdp-price">
            {priceInfo(view).off > 0 && <span className="sale-badge sale-badge-inline">-{priceInfo(view).off}%</span>}
            <PriceBlock product={view} settings={settings} size="lg" />
            {priceInfo(view).old && <p className="pdp-save">Você economiza {money(priceInfo(view).old - priceInfo(view).price)}</p>}
          </div>
          <p className="pdp-desc">{product.description}</p>

          {product.notes && (
            <dl className="notes">
              <div><dt>Topo</dt><dd>{product.notes.top || '—'}</dd></div>
              <div><dt>Coração</dt><dd>{product.notes.heart || '—'}</dd></div>
              <div><dt>Fundo</dt><dd>{product.notes.base || '—'}</dd></div>
            </dl>
          )}

          {variants.length > 0 && (
            <div className="variant-pick" role="radiogroup" aria-label="Tamanho">
              <p className="variant-title">Tamanho: <strong>{selected?.label}</strong></p>
              <div className="variant-options">
                {variants.map((v) => {
                  const out = Number(v.stock) <= 0;
                  return (
                    <button key={v.id} type="button" role="radio" aria-checked={selected?.id === v.id} className={`variant-opt ${selected?.id === v.id ? "on" : ""} ${out ? "out" : ""}`} onClick={() => { setVariantId(v.id); setQty(1); }}>
                      <strong>{v.label}</strong>
                      <span>{out ? "Esgotado" : money(v.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pdp-buy">
            <div className="qty qty-lg">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuir"><Icon name="minus" size={14} /></button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} aria-label="Aumentar"><Icon name="plus" size={14} /></button>
            </div>
            {soldOut ? (
              <StockAlertButton product={product} variant={selected} />
            ) : (
            <button className="btn btn-dark grow" onClick={() => add(product, qty, selected)}>
              {soldOut ? 'Esgotada' : `Adicionar à sacola · ${money(view.price * qty)}`}
            </button>
            )}
          </div>

          <BenefitsBar variant="pills" />

          {isFirebaseReady && !String(product.id).startsWith('demo-') && <FreteCalc productId={product.id} variant={selected?.id} qty={qty} />}

          <ul className="specs">
            {product.size && <li><span>Peso</span>{product.size}</li>}
            {product.burnTime && <li><span>Tempo de queima</span>{product.burnTime}</li>}
            <li><span>Cera</span>Vegetal (soja e coco)</li>
            <li><span>Pavio</span>Algodão, sem chumbo</li>
          </ul>
        </div>
      </div>

      {isFirebaseReady && !String(product.id).startsWith('demo-') && <ProductReviews product={product} />}

      {related.length > 0 && (
        <section className="section">
          <h2 className="h2 center">Você também pode gostar</h2>
          <div className="grid-3">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
