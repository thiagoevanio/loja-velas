import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { STORE } from '../config';
import { Icon } from './Icon';
import SearchBox from './SearchBox';
import { useCustomerUnread } from '../lib/chat';
import { useProducts, useSettings } from '../lib/data';
import { collectionLink, mergeCollections, useCollections } from '../lib/collections';

export default function Header() {
  const { user, profile, isAdmin, logout } = useAuth();
  const { count, setOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const { pathname } = useLocation();
  const accRef = useRef(null);
  const unread = useCustomerUnread(user?.uid);
  const { collections: registry } = useCollections();
  const { products } = useProducts();
  const cols = mergeCollections(registry, products).filter((c) => c.count > 0);
  const [colOpen, setColOpen] = useState(false);
  const colRef = useRef(null);
  useEffect(() => {
    if (!colOpen) return undefined;
    const close = (e) => colRef.current && !colRef.current.contains(e.target) && setColOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [colOpen]);
  useEffect(() => setColOpen(false), [pathname]);
  const announcement = String(useSettings().announcement || '').trim();

  // Faixa de aviso no topo: aumenta a altura do cabeçalho para o conteúdo não ficar escondido.
  useEffect(() => {
    document.documentElement.classList.toggle('has-announce', Boolean(announcement));
    return () => document.documentElement.classList.remove('has-announce');
  }, [announcement]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenu(false);
    setAccount(false);
  }, [pathname]);

  useEffect(() => {
    const close = (e) => accRef.current && !accRef.current.contains(e.target) && setAccount(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Menu aberto no celular: trava a rolagem da página e fecha com Esc.
  useEffect(() => {
    if (!menu) return undefined;
    document.documentElement.classList.add('menu-locked');
    const onKey = (e) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.classList.remove('menu-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const transparent = pathname === '/' && !scrolled && !menu;

  return (
    <header className={`header ${transparent ? 'is-transparent' : ''} ${menu ? 'menu-open' : ''}`}>
      {announcement && <div className="announce">{announcement}</div>}
      <div className="container header-inner">
        <button className="icon-btn only-mobile" aria-label="Menu" onClick={() => setMenu((m) => !m)}>
          <Icon name={menu ? 'close' : 'menu'} />
        </button>

        <nav className="nav nav-left">
          <NavLink to="/loja" end>Loja</NavLink>
          {cols.length > 0 && (
            <div className="nav-drop" ref={colRef} onMouseEnter={() => setColOpen(true)} onMouseLeave={() => setColOpen(false)}>
              <button type="button" className={`nav-drop-btn ${colOpen ? 'open' : ''}`} aria-expanded={colOpen} onClick={() => setColOpen((o) => !o)}>
                Coleções <Icon name="chevron" size={16} />
              </button>
              {colOpen && (
                <div className="nav-drop-menu">
                  {cols.map((c) => (
                    <Link key={c.id} to={collectionLink(c.name)}>
                      <span className="nav-drop-thumb">{c.cover ? <img src={c.cover} alt="" /> : null}</span>
                      <span><strong>{c.name}</strong><small>{c.count} {c.count === 1 ? 'vela' : 'velas'}</small></span>
                    </Link>
                  ))}
                  <Link to="/loja" className="nav-drop-all">Ver todas as velas →</Link>
                </div>
              )}
            </div>
          )}
          <NavLink to="/sobre">Atelier</NavLink>
          <NavLink to="/mensagens">Contato</NavLink>
        </nav>

        <Link to="/" className="logo" aria-label={STORE.name}>
          <img className="logo-img" src="/brand/logo-header.png" alt={STORE.name} width="740" height="192" />
        </Link>

        <div className="nav nav-right">
          <SearchBox />
          {user && (
            <Link className="icon-btn hide-xs" to="/favoritos" aria-label="Meus favoritos"><Icon name="heart" /></Link>
          )}
          <div className="account" ref={accRef}>
            {user ? (
              <button className="icon-btn" onClick={() => setAccount((a) => !a)} aria-label="Minha conta">
                {user.photoURL ? <img className="avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <Icon name="user" />}
                {unread && <span className="badge badge-dot" aria-label="Nova mensagem" />}
              </button>
            ) : (
              <Link className="icon-btn" to="/entrar" aria-label="Entrar">
                <Icon name="user" />
              </Link>
            )}
            {account && user && (
              <div className="dropdown">
                <p className="dropdown-name">{profile?.name || user.displayName}</p>
                <p className="dropdown-mail">{user.email}</p>
                <Link to="/perfil">Meus dados</Link>
                <Link to="/pedidos">Meus pedidos</Link>
                <Link to="/favoritos">Meus favoritos</Link>
                <Link to="/avaliacoes">Minhas avaliações</Link>
                <Link to="/mensagens">Mensagens {unread && <span className="badge badge-inline">nova</span>}</Link>
                {isAdmin && <Link to="/admin" className="dropdown-admin">Painel da loja</Link>}
                <button onClick={logout}>Sair</button>
              </div>
            )}
          </div>
          <button className="icon-btn cart-btn" onClick={() => setOpen(true)} aria-label="Carrinho">
            <Icon name="bag" />
            {count > 0 && <span className="badge">{count}</span>}
          </button>
        </div>
      </div>

      {menu && (
        <nav className="mobile-menu">
          <NavLink to="/loja" end>Loja</NavLink>
          {cols.length > 0 && (
            <div className="mobile-cols">
              <span>Coleções</span>
              {cols.map((c) => <Link key={c.id} to={collectionLink(c.name)}>{c.name}</Link>)}
            </div>
          )}
          <NavLink to="/sobre">Atelier</NavLink>
          <NavLink to="/mensagens">Contato</NavLink>
          {user ? (
            <>
              <NavLink to="/perfil">Meus dados</NavLink>
              <NavLink to="/pedidos">Meus pedidos</NavLink>
              <NavLink to="/favoritos">Meus favoritos</NavLink>
              <NavLink to="/avaliacoes">Minhas avaliações</NavLink>
              {isAdmin && <NavLink to="/admin">Painel da loja</NavLink>}
              <button onClick={logout}>Sair</button>
            </>
          ) : (
            <NavLink to="/entrar">Entrar</NavLink>
          )}
        </nav>
      )}
    </header>
  );
}
