import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useSettings } from '../lib/data';
import ProductMedia from './ProductMedia';
import PriceBlock from './PriceBlock';
import { Icon } from './Icon';
import { priceInfo } from '../lib/pricing';
import { Stars } from './Stars';
import FavButton from './FavButton';

export default function ProductCard({ product }) {
  const { add } = useCart();
  const navigate = useNavigate();
  // Vela com tamanhos: o cliente escolhe o tamanho na página da vela.
  const hasSizes = Array.isArray(product.variants) && product.variants.length > 0;
  const buy = () => (hasSizes ? navigate(`/produto/${product.id}`) : add(product));
  const settings = useSettings();
  const soldOut = Number(product.stock) <= 0;
  const lowStock = !soldOut && Number(product.stock) <= 3;
  const hasSecond = product.images?.length > 1;
  const { off } = priceInfo(product);

  return (
    <article className="card">
      <div className="card-media">
        <Link to={`/produto/${product.id}`} aria-label={product.name}>
          <ProductMedia product={product} />
          {hasSecond && <ProductMedia product={product} index={1} className="card-media-alt" />}
        </Link>
        <FavButton productId={product.id} className="card-fav" />
        <div className="card-badges">
          {off > 0 && !soldOut && <span className="sale-badge">-{off}%</span>}
          {soldOut && <span className="tag">Esgotada</span>}
          {lowStock && <span className="tag tag-warn">Últimas {product.stock}</span>}
          {!soldOut && !off && product.featured && <span className="tag">Mais amada</span>}
        </div>
        {!soldOut && (
          <button className="card-add" onClick={buy} aria-label={`Adicionar ${product.name} à sacola`}>
            <Icon name="plus" size={20} />
          </button>
        )}
      </div>
      <div className="card-body">
        <Link to={`/produto/${product.id}`} className="card-title">{product.name}</Link>
        {Number(product.ratingCount) > 0 && (
          <span className="card-rating">
            <Stars value={Math.round(product.ratingAvg * 2) / 2} size={14} />
            <span>({product.ratingCount})</span>
          </span>
        )}
        {product.notes && (
          <p className="card-notes">
            {[product.notes.top, product.notes.heart, product.notes.base].filter(Boolean).join(', ')}
          </p>
        )}
        <PriceBlock product={product} settings={settings} />
        <button className="btn btn-dark card-buy" onClick={buy} disabled={soldOut}>
          {soldOut ? 'Esgotada' : hasSizes ? 'Escolher tamanho' : 'Comprar'}
        </button>
      </div>
    </article>
  );
}
