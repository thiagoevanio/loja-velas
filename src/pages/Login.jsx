import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFirebaseReady } from '../firebase';
import CandleArt from '../components/CandleArt';
import { Icon } from '../components/Icon';
import { authMessage } from '../lib/authErrors';

export default function Login({ from: fromProp }) {
  const { user, login, profileComplete, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const from = fromProp || location.state?.from || '/';
  const toAdmin = from.startsWith('/admin'); // veio tentando abrir o painel do dono

  useEffect(() => {
    if (!user || loading) return;
    if (toAdmin) {
      // O dono vai direto ao painel, sem precisar preencher endereço de entrega.
      navigate(from, { replace: true });
    } else {
      navigate(profileComplete ? from : '/perfil', { replace: true, state: { from, welcome: !profileComplete } });
    }
  }, [user, loading, profileComplete, from, toAdmin, navigate]);

  const handle = async () => {
    setError('');
    setBusy(true);
    try {
      await login();
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
        setError('Não foi possível entrar com o Google. Tente novamente.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-art"><CandleArt color="#F2B544" /></div>
      <div className="auth-panel">
        {toAdmin ? (
          <>
            <p className="eyebrow">Área do dono</p>
            <h1 className="h1">Painel da loja</h1>
            <p className="lead">Entre com seu e-mail e senha de administrador, ou com a conta Google da loja.</p>
          </>
        ) : (
          <>
            <h1 className="h1">Entre na sua conta</h1>
            <p className="lead">Use sua conta Google para finalizar compras, acompanhar pedidos e falar com o atelier.</p>
          </>
        )}

        {toAdmin && isFirebaseReady && <PasswordLogin />}

        <button className="btn btn-google" onClick={handle} disabled={busy || !isFirebaseReady}>
          <Icon name="google" size={20} />
          {busy ? 'Conectando…' : 'Continuar com Google'}
        </button>

        {!isFirebaseReady && (
          <p className="notice">
            O login com Google fica desligado até o Firebase ser configurado (passo a passo no arquivo LEIA-ME.md).
            Enquanto isso, você pode <Link className="link-btn" to="/admin">ver o painel do dono com pedidos de exemplo</Link>.
          </p>
        )}
        {error && <p className="error">{error}</p>}

        <p className="muted small">
          {!toAdmin && 'Ao continuar, você concorda em receber comunicações sobre seus pedidos. '}
          <Link className="link-btn" to="/">Voltar à loja</Link>
        </p>
      </div>
    </div>
  );
}

/** Formulário de e-mail e senha, mostrado só no acesso ao painel do dono. */
function PasswordLogin() {
  const { loginWithPassword, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      await loginWithPassword(email, password);
    } catch (err) {
      setMsg({ type: 'error', text: authMessage(err) });
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) {
      setMsg({ type: 'error', text: 'Digite seu e-mail acima e clique de novo em "Esqueci a senha".' });
      return;
    }
    try {
      await resetPassword(email);
      setMsg({ type: 'ok', text: 'Se esse e-mail tiver senha cadastrada, enviamos um link para criar uma nova. Veja também o spam.' });
    } catch (err) {
      setMsg({ type: 'error', text: authMessage(err) });
    }
  };

  return (
    <form className="form login-form" onSubmit={submit}>
      <label className="field">
        <span>E-mail</span>
        <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Senha</span>
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <button className="btn btn-dark btn-block" disabled={busy}>{busy ? 'Entrando…' : 'Entrar no painel'}</button>
      <button type="button" className="link-muted forgot" onClick={forgot}>Esqueci a senha</button>
      {msg.text && <p className={msg.type === 'error' ? 'error' : 'form-msg'} role="status">{msg.text}</p>}
      <div className="or"><span>ou</span></div>
    </form>
  );
}
