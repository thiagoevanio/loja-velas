import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../lib/data';
import { mergeCollections, useCollections } from '../lib/collections';
import ProductCard from '../components/ProductCard';
import { matchesSearch } from '../components/SearchBox';
import { priceInfo } from '../lib/pricing';

export default function Shop() {
  const { products, loading } = useProducts();
  const { collections: registry } = useCollections();
  const [params, setParams] = useSearchParams();
  const filter = params.get('colecao') || 'Todas';
  const q = params.get('q') || '';
  const setFilter = (c) => setParams(c === 'Todas' ? {} : { colecao: c }, { replace: true });
  const [sort, setSort] = useState('recentes');

  const cols = useMemo(() => mergeCollections(registry, products).filter((c) => c.count > 0), [registry, products]);
  const current = cols.find((c) => c.name === filter);

  const list = useMemo(() => {
    let l = filter === 'Todas' ? products : products.filter((p) => p.collection === filter);
    if (q) l = l.filter((p) => matchesSearch(p, q));
    if (sort === 'menor') l = [...l].sort((a, b) => a.price - b.price);
    if (sort === 'maior') l = [...l].sort((a, b) => b.price - a.price);
    if (sort === 'promo') l = [...l].sort((a, b) => priceInfo(b).off - priceInfo(a).off);
    if (sort === 'avaliadas') l = [...l].sort((a, b) => (Number(b.ratingAvg) || 0) - (Number(a.ratingAvg) || 0) || (Number(b.ratingCount) || 0) - (Number(a.ratingCount) || 0));
    return l;
  }, [products, filter, sort, q]);

  return (
    <div className="container page">
      <header className="page-head">
        {q ? (
          <>
            <p className="eyebrow">Busca</p>
            <h1 className="h1">“{q}”</h1>
            <p className="lead">{list.length} {list.length === 1 ? 'vela encontrada' : 'velas encontradas'} · <button className="link-muted" onClick={() => setParams({}, { replace: true })}>limpar busca</button></p>
          </>
        ) : current ? (
          <>
            <p className="eyebrow">Coleção</p>
            <h1 className="h1">{current.name}</h1>
            {current.description && <p className="lead">{current.description}</p>}
          </>
        ) : (
          <>
            <h1 className="h1">Todas as velas</h1>
            <p className="lead">Escolha pela coleção ou pelo perfume: cada uma tem notas de topo, coração e fundo.</p>
          </>
        )}
      </header>

      <div className="toolbar">
        <div className="chips">
          <button className={`chip ${filter === 'Todas' ? 'active' : ''}`} onClick={() => setFilter('Todas')}>Todas</button>
          {cols.map((c) => (
            <button key={c.id} className={`chip ${filter === c.name ? 'active' : ''}`} onClick={() => setFilter(c.name)}>
              {c.name}
            </button>
          ))}
        </div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
          <option value="recentes">Mais recentes</option>
          <option value="menor">Menor preço</option>
          <option value="maior">Maior preço</option>
          {products.some((p) => priceInfo(p).off > 0) && <option value="promo">Maiores descontos</option>}
          {products.some((p) => Number(p.ratingCount) > 0) && <option value="avaliadas">Mais bem avaliadas</option>}
        </select>
      </div>

      {loading ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : list.length ? (
        <div className="grid-3">
          {list.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      ) : (
        <p className="empty">Nenhuma vela nesta coleção ainda. Volte em breve.</p>
      )}
    </div>
  );
}
