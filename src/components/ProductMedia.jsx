import CandleArt from './CandleArt';

/** Mostra a primeira foto do produto ou, se não houver, a ilustração. */
export default function ProductMedia({ product, index = 0, className = '' }) {
  const img = product?.images?.[index]?.url;
  return (
    <div className={`product-media ${className}`}>
      {img ? <img src={img} alt={product.name} loading="lazy" /> : <CandleArt color={product?.color || '#F2B544'} label={product?.name} />}
    </div>
  );
}
