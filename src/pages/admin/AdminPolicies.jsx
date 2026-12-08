import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady } from '../../firebase';
import { POLICIES, POLICY_TEMPLATES, policyText, usePolicyTexts, useStoreInfo } from '../../lib/store';
import RichText from '../../components/RichText';
import { Icon } from '../../components/Icon';

/** Painel → Políticas: editar os textos de trocas, envio, privacidade e termos. */
export default function AdminPolicies() {
  const texts = usePolicyTexts();
  const info = useStoreInfo();
  const [key, setKey] = useState(POLICIES[0].key);
  const [body, setBody] = useState('');
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const policy = POLICIES.find((p) => p.key === key);
  const custom = Boolean(texts[key]?.body?.trim());

  useEffect(() => {
    if (!dirty) setBody(texts[key]?.body?.trim() ? texts[key].body : POLICY_TEMPLATES[key]);
  }, [texts, key, dirty]);

  const pick = (k) => {
    if (dirty && !window.confirm('Você tem alterações não salvas. Trocar de página mesmo assim?')) return;
    setDirty(false);
    setKey(k);
    setMsg('');
    setPreview(false);
  };

  const save = async (value) => {
    if (!isFirebaseReady) return setMsg('Modo demonstração: nada é salvo.');
    setSaving(true);
    setMsg('');
    try {
      // Igual ao modelo = guarda vazio, assim o texto continua acompanhando os dados da loja.
      const same = value.trim() === POLICY_TEMPLATES[key].trim();
      await setDoc(doc(db, 'settings', 'policies'), { [key]: { body: same ? '' : value.slice(0, 30000), updatedAt: serverTimestamp() } }, { merge: true });
      setDirty(false);
      setMsg(same ? 'Usando o texto-modelo.' : 'Texto salvo. Já está no site.');
    } catch {
      setMsg('Não foi possível salvar. Confira sua conexão.');
    } finally {
      setSaving(false);
    }
  };

  const restore = () => {
    if (!window.confirm('Voltar para o texto-modelo? O seu texto editado será substituído.')) return;
    setBody(POLICY_TEMPLATES[key]);
    save(POLICY_TEMPLATES[key]);
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Políticas da loja</h1>
        <a href={`/politicas/${policy.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Icon name="external" size={16} /> Ver no site</a>
      </header>

      {!info.complete && (
        <p className="notice">
          Os textos usam os seus dados (nome, CPF/CNPJ, endereço, e-mail e WhatsApp). Preencha em <strong>Dados da loja</strong> para eles aparecerem completos.
        </p>
      )}

      <div className="chips" style={{ marginBottom: 16 }}>
        {POLICIES.map((p) => (
          <button key={p.key} className={`chip ${key === p.key ? 'active' : ''}`} onClick={() => pick(p.key)}>
            {p.title}{texts[p.key]?.body?.trim() ? ' ✎' : ''}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="policy-edit-head">
          <p className="muted small">
            {custom ? 'Texto personalizado por você.' : 'Texto-modelo pronto. Revise e ajuste ao seu jeito de trabalhar.'}
          </p>
          <div className="chips">
            <button className={`chip ${!preview ? 'active' : ''}`} onClick={() => setPreview(false)}>Editar</button>
            <button className={`chip ${preview ? 'active' : ''}`} onClick={() => setPreview(true)}>Ver como fica</button>
          </div>
        </div>

        {preview ? (
          <div className="policy-preview">
            <RichText text={policyText(key, { [key]: { body } }, info)} />
          </div>
        ) : (
          <>
            <textarea className="textarea policy-textarea" value={body} onChange={(e) => { setBody(e.target.value); setDirty(true); }} rows={22} />
            <details className="manual-status">
              <summary>Como formatar o texto</summary>
              <ul className="small">
                <li><code>## Título</code> cria um subtítulo.</li>
                <li><code>- item</code> cria uma lista.</li>
                <li><code>**palavra**</code> deixa em negrito.</li>
                <li>Deixe uma linha em branco entre parágrafos.</li>
                <li>
                  Use <code>{'{{email}}'}</code>, <code>{'{{whatsapp}}'}</code>, <code>{'{{nome}}'}</code>, <code>{'{{documento}}'}</code>, <code>{'{{endereco}}'}</code>,{' '}
                  <code>{'{{horario}}'}</code> e <code>{'{{prazo_preparo}}'}</code>: o site troca pelos seus dados automaticamente.
                </li>
              </ul>
            </details>
          </>
        )}

        <div className="form-actions" style={{ marginTop: 14 }}>
          <button className="btn btn-dark" disabled={saving || !dirty} onClick={() => save(body)}>{saving ? 'Salvando…' : 'Salvar texto'}</button>
          {custom && <button className="link-muted" onClick={restore}>Voltar ao texto-modelo</button>}
          {msg && <p className="form-msg" role="status">{msg}</p>}
        </div>
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>
        Os modelos seguem o Código de Defesa do Consumidor e a LGPD, mas não substituem a orientação de um advogado ou contador.
      </p>
    </div>
  );
}
