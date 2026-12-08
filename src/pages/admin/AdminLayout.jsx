import { Link, NavLink, Outlet } from 'react-router-dom';
import { isFirebaseReady } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useUnreadCount } from '../../lib/chat';
import { Icon } from '../../components/Icon';
import InstallButton from '../../components/InstallButton';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const unread = useUnreadCount();

  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/" className="logo logo-admin">
          <span className="logo-mark">Aroma Suave</span>
          <span className="logo-sub">Painel</span>
        </Link>
        <nav className="admin-nav">
          <NavLink end to="/admin"><Icon name="grid" /> Visão geral</NavLink>
          <NavLink to="/admin/produtos"><Icon name="box" /> Produtos</NavLink>
          <NavLink to="/admin/colecoes"><Icon name="layers" /> Coleções</NavLink>
          <NavLink to="/admin/pedidos"><Icon name="bag" /> Pedidos</NavLink>
          <NavLink to="/admin/mensagens">
            <Icon name="chat" /> Mensagens {unread > 0 && <span className="badge badge-inline">{unread}</span>}
          </NavLink>
          <NavLink to="/admin/cupons"><Icon name="tag" /> Cupons</NavLink>
          <NavLink to="/admin/relatorios"><Icon name="chart" /> Relatórios</NavLink>
          <NavLink to="/admin/avaliacoes"><Icon name="star" /> Avaliações</NavLink>
          <NavLink to="/admin/frete"><Icon name="truck" /> Frete</NavLink>
          <NavLink to="/admin/pagina-inicial"><Icon name="home" /> Início e promoções</NavLink>
          <NavLink to="/admin/atelier"><Icon name="hand" /> Página do atelier</NavLink>
          <NavLink to="/admin/loja"><Icon name="pin" /> Dados da loja</NavLink>
          <NavLink to="/admin/politicas"><Icon name="shield" /> Políticas</NavLink>
          <NavLink to="/admin/conta"><Icon name="user" /> Minha conta</NavLink>
        </nav>
        <InstallButton label="Instalar painel" className="btn btn-light btn-sm admin-install" />
        <div className="admin-user">
          <p className="small">{user?.email || 'Modo demonstração'}</p>
          <Link to="/" className="link-muted small"><Icon name="external" size={14} /> Ver loja</Link>
          {user && <button className="link-muted small" onClick={logout}>Sair</button>}
        </div>
      </aside>
      <section className="admin-main">
        {!isFirebaseReady && (
          <p className="notice admin-demo">
            <strong>Modo demonstração.</strong> Os pedidos e as mensagens abaixo são exemplos, para você conhecer o painel.
            Nada do que fizer aqui é salvo. O painel de verdade começa a funcionar quando o Firebase for configurado.
          </p>
        )}
        <Outlet />
      </section>
    </div>
  );
}
