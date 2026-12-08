import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProducts } from '../lib/data';
import { money } from '../lib/format';
import { Icon } from './Icon';
import ProductMedia from './ProductMedia';

/** Tira acentos e deixa minúsculo ("Lavanda Provençal" -> "lavanda provencal"). */
export const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A vela combina com a busca? Procura em nome, coleção, notas, descrição e tamanhos. */
export function matchesSearch(p, q) {
  const words = normalize(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = normalize(
    [p.name, p.collection, p.description, p.notes?.top, p.notes?.heart, p.notes?.base, p.size, ...(p.variants || []).map((v) => v.label)].join(' '),
  );
  return words.every((w) => hay.includes(w));
}

/** Lupa no topo: abre um campo de busca com resultados na hora. */
export default function SearchBox() {
  const { products } = useProducts();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const input = useRef(null);
  const box = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    input.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const results = useMemo(() => (q.trim().length < 2 ? [] : products.filter((p) => matchesSearch(p, q)).slice(0, 6)), [products, q]);

  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    navigate(`/loja?q=${encodeURIComponent(q.trim())}`);
  };
  const close = () => {
    setOpen(false);
    setQ('');
  };

  return (
    <div className="search" ref={box}>
      <button className="icon-btn" aria-label="Buscar velas" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="search" />
      </button>
      {open && (
        <div className="search-pop" role="dialog" aria-label="Buscar velas">
          <form onSubmit={submit} className="search-form">
            <Icon name="search" size={20} />
            <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, perfume ou coleção…" aria-label="Buscar" />
            <button type="button" className="icon-btn" onClick={close} aria-label="Fechar busca"><Icon name="close" size={18} /></button>
          </form>
          {q.trim().length >= 2 && (
            <div className="search-results">
              {results.length ? (
                <>
                  {results.map((p) => (
                    <Link key={p.id} to={`/produto/${p.id}`} onClick={close} className="search-item">
                      <span className="search-thumb"><ProductMedia product={p} /></span>
                      <span className="search-name"><strong>{p.name}</strong><small>{p.collection || p.notes?.top || ''}</small></span>
                      <span className="search-price">{p.variants?.length > 1 ? 'a partir de ' : ''}{money(p.price)}</span>
                    </Link>
                  ))}
                  <button className="search-all" onClick={submit}>Ver todos os resultados para “{q.trim()}” →</button>
                </>
              ) : (
                <p className="muted search-empty">Nenhuma vela encontrada para “{q.trim()}”. Tente outro perfume ou nome.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
