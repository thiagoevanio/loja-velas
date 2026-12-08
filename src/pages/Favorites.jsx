import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../lib/data';
import { useFavorites } from '../lib/favorites';
import ProductCard from '../components/ProductCard';

/** Meus favoritos */
export default function Favorites() {
  const { user } = useAuth();
  const { products, loading } = useProducts();
  const { ids } = useFavorites();
  const list = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);

  return (
    <div className="container page">
      <header className="page-head">
        <h1 className="h1">Meus favoritos</h1>
        <p className="lead">
          {list.length ? `${list.length} ${list.length === 1 ? 'vela salva' : 'velas salvas'}.` : 'Toque no coração de uma vela para guardar aqui.'}
          {!user && list.length > 0 && <> <Link to="/entrar" state={{ from: '/favoritos' }}>Entre</Link> para ver seus favoritos em qualquer aparelho.</>}
        </p>
      </header>
      {loading ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : list.length ? (
        <div className="grid-3">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      ) : (
        <div className="panel center">
          <p className="muted">Você ainda não favoritou nenhuma vela.</p>
          <Link to="/loja" className="btn btn-dark">Ver velas</Link>
        </div>
      )}
    </div>
  );
}
