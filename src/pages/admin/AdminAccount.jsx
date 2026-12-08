import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { authMessage } from '../../lib/authErrors';
import { isFirebaseReady } from '../../firebase';

/** O dono cria (ou troca) a senha para entrar no painel sem o botão do Google. */
export default function AdminAccount() {
  const { user, hasPassword, setAccountPassword } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const submit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    if (!isFirebaseReady) return setMsg({ type: 'error', text: 'Disponível depois de configurar o Firebase.' });
    if (pw.length < 8) return setMsg({ type: 'error', text: 'A senha precisa ter pelo menos 8 caracteres.' });
    if (pw !== pw2) return setMsg({ type: 'error', text: 'As duas senhas não são iguais.' });
    setBusy(true);
    try {
      await setAccountPassword(pw);
      setPw('');
      setPw2('');
      setMsg({ type: 'ok', text: hasPassword ? 'Senha trocada.' : 'Senha criada! A partir de agora você também pode entrar no painel com e-mail e senha.' });
    } catch (err) {
      setMsg({ type: 'error', text: authMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Minha conta</h1>
      </header>

      <div className="admin-cols">
        <form className="panel form" onSubmit={submit}>
          <h3 className="h3">{hasPassword ? 'Trocar senha' : 'Criar senha de acesso'}</h3>
          <p className="muted">
            Login do painel: <strong>{user?.email}</strong>.{' '}
            {hasPassword
              ? 'Você já entra com e-mail e senha. Use o formulário para trocar a senha.'
              : 'Crie uma senha para entrar no painel com e-mail e senha, sem precisar do botão do Google.'}
          </p>
          <label className="field">
            <span>Nova senha (mínimo 8 caracteres)</span>
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <label className="field">
            <span>Repita a senha</span>
            <input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </label>
          <div className="form-actions">
            <button className="btn btn-dark" disabled={busy || !pw}>{busy ? 'Salvando…' : hasPassword ? 'Trocar senha' : 'Criar senha'}</button>
          </div>
          {msg.text && <p className={msg.type === 'error' ? 'error' : 'form-msg'} role="status" style={{ marginTop: 12 }}>{msg.text}</p>}
        </form>

        <section className="panel panel-soft">
          <h3 className="h3">Como entrar no painel</h3>
          <p className="muted">
            Abra o endereço do site com <strong>/admin</strong> no final, ou clique em "Área do dono" no rodapé. Entre
            com e-mail e senha, ou com o botão do Google. Se esquecer a senha, use "Esqueci a senha" na tela de login.
          </p>
        </section>
      </div>
    </div>
  );
}
