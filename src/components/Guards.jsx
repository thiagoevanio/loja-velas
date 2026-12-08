import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFirebaseReady } from '../firebase';
import Login from '../pages/Login';

function Loading() {
  return (
    <div className="page-loading">
      <span className="spinner" />
    </div>
  );
}

/** Páginas do cliente: exigem login com Google. */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (!isFirebaseReady) return <Navigate to="/entrar" replace />;
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  return children;
}

/**
 * Painel do dono: só entra quem fez login com um e-mail de administrador.
 * (Quem realmente protege os dados são as regras do Firebase; aqui é só a tela.)
 * No modo demonstração não há dados reais, então o painel abre com exemplos.
 */
export function RequireAdmin({ children }) {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (!isFirebaseReady) return children;
  if (loading) return <Loading />;
  // A tela de login aparece no próprio endereço /admin, para o app do painel não sair dele.
  if (!user) return <Login from={location.pathname} />;
  if (!isAdmin) return <Restricted />;
  return children;
}

function Restricted() {
  const { user, logout } = useAuth();
  return (
    <div className="restricted">
      <div>
        <h1 className="h1">Área do dono da loja</h1>
        <p className="lead">
          Você entrou como <strong>{user.email}</strong>, e essa conta não tem acesso ao painel.
        </p>
        <div className="hero-actions">
          <Link to="/" className="btn btn-dark">Voltar à loja</Link>
          <button className="btn btn-ghost" onClick={logout}>Entrar com outra conta</button>
        </div>
      </div>
    </div>
  );
}
