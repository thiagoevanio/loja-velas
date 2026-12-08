import { useState } from 'react';
import { isFirebaseReady, removeFile } from '../../firebase';
import { useProducts } from '../../lib/data';
import { COLLECTION_SUGGESTIONS, removeCollection, renameCollection, saveCollection, saveOrder, useCollections } from '../../lib/collections';
import MediaUploader, { MEDIA_SPECS } from '../../components/MediaUploader';
import { Icon } from '../../components/Icon';

const DEMO = 'Modo demonstração: nada é salvo.';

/** Painel → Coleções: criar, renomear, ordenar, esconder e apagar coleções temáticas. */
export default function AdminCollections() {
  const { collections, ready } = useCollections({ all: true });
  const { products } = useProducts({ all: true });
  const [editing, setEditing] = useState(null); // id | 'new'
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const count = (name) => products.filter((p) => p.collection === name).length;
  const names = new Set(collections.map((c) => c.name.toLowerCase()));
  // Nomes usados nas velas que ainda não viraram coleção cadastrada.
  const orphan = [...new Set(products.map((p) => p.collection).filter(Boolean))].filter((n) => !names.has(n.toLowerCase()));
  const suggestions = COLLECTION_SUGGESTIONS.filter((n) => !names.has(n.toLowerCase()));
  const nextOrder = collections.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0) + 1;

  const run = async (fn, ok) => {
    if (!isFirebaseReady) return setMsg(DEMO);
    setBusy(true);
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
    } catch (e) {
      setMsg(e?.message?.startsWith('Dê') ? e.message : 'Não foi possível salvar. Confira sua conexão.');
    } finally {
      setBusy(false);
    }
  };

  const quickAdd = (names) =>
    run(async () => {
      let order = nextOrder;
      for (const name of names) await saveCollection(null, { name, order: order++ });
    }, names.length === 1 ? `Coleção "${names[0]}" criada.` : `${names.length} coleções criadas.`);

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= collections.length) return;
    const list = [...collections];
    [list[i], list[j]] = [list[j], list[i]];
    run(() => saveOrder(list));
  };

  const remove = (c) => {
    const n = count(c.name);
    const warn = n ? ` As ${n} velas dela continuam na loja, só ficam sem coleção.` : '';
    if (!window.confirm(`Apagar a coleção "${c.name}"?${warn}`)) return;
    run(async () => {
      await removeCollection(c);
      if (c.image?.path) removeFile(c.image.path).catch(() => {});
    }, 'Coleção apagada.');
  };

  if (!ready) return <div className="page-loading"><span className="spinner" /></div>;

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Coleções</h1>
        <button className="btn btn-dark" onClick={() => setEditing('new')} disabled={busy}><Icon name="plus" size={16} /> Nova coleção</button>
      </header>
      <p className="muted" style={{ marginTop: -12 }}>
        As coleções aparecem no menu <strong>Coleções</strong> lá em cima, na loja e na página inicial. Para colocar uma vela numa coleção,
        edite a vela em <strong>Produtos</strong>.
      </p>
      {msg && <p className="form-msg" role="status">{msg}</p>}

      {editing === 'new' && (
        <CollectionForm
          initial={{ name: '', description: '', image: null, active: true, order: nextOrder }}
          onCancel={() => setEditing(null)}
          onSave={(data) => run(async () => { await saveCollection(null, data); setEditing(null); }, 'Coleção criada.')}
          busy={busy}
        />
      )}

      {(orphan.length > 0 || suggestions.length > 0) && (
        <div className="panel col-quick">
          {orphan.length > 0 && (
            <div>
              <strong>Já usadas nas suas velas:</strong>
              <div className="chips">
                {orphan.map((n) => <span key={n} className="chip">{n}</span>)}
                <button className="btn btn-outline btn-sm" onClick={() => quickAdd(orphan)} disabled={busy}>Cadastrar {orphan.length === 1 ? 'essa' : 'todas'}</button>
              </div>
            </div>
          )}
          {suggestions.length > 0 && (
            <div>
              <strong>Ideias para criar com 1 clique:</strong>
              <div className="chips">
                {suggestions.map((n) => (
                  <button key={n} className="chip" onClick={() => quickAdd([n])} disabled={busy}><Icon name="plus" size={14} /> {n}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!collections.length ? (
        <div className="panel center"><p className="muted">Nenhuma coleção ainda. Crie a primeira acima.</p></div>
      ) : (
        <div className="col-list">
          {collections.map((c, i) =>
            editing === c.id ? (
              <CollectionForm
                key={c.id}
                initial={c}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={(data) =>
                  run(async () => {
                    if (data.name.trim() !== c.name) await renameCollection(c, data.name);
                    await saveCollection(c.id, { ...data, order: c.order });
                    if (c.image?.path && c.image.path !== data.image?.path) removeFile(c.image.path).catch(() => {});
                    setEditing(null);
                  }, 'Coleção salva.')
                }
              />
            ) : (
              <div key={c.id} className={`col-row ${c.active === false ? 'is-off' : ''}`}>
                <div className="col-thumb">{c.image?.url ? <img src={c.image.url} alt="" /> : <Icon name="grid" />}</div>
                <div className="col-info">
                  <strong>{c.name}</strong>
                  <span className="muted small">
                    {count(c.name)} {count(c.name) === 1 ? 'vela' : 'velas'}
                    {c.active === false ? ' · escondida da loja' : ''}
                  </span>
                  {c.description && <span className="muted small col-desc">{c.description}</span>}
                </div>
                <div className="col-actions">
                  <button className="icon-btn" onClick={() => move(i, -1)} disabled={busy || i === 0} aria-label="Subir">↑</button>
                  <button className="icon-btn" onClick={() => move(i, 1)} disabled={busy || i === collections.length - 1} aria-label="Descer">↓</button>
                  <button className="icon-btn" onClick={() => setEditing(c.id)} aria-label="Editar"><Icon name="edit" size={18} /></button>
                  <button className="icon-btn" onClick={() => remove(c)} disabled={busy} aria-label="Apagar"><Icon name="trash" size={18} /></button>
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </div>
  );
}

function CollectionForm({ initial, onSave, onCancel, busy }) {
  const [f, setF] = useState({ name: initial.name || '', description: initial.description || '', image: initial.image || null, active: initial.active !== false });
  return (
    <form className="panel form col-form" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <div className="admin-cols">
        <div>
          <label className="field">
            <span>Nome da coleção</span>
            <input required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Religiosa" autoFocus />
          </label>
          <label className="field">
            <span>Descrição (aparece no topo da coleção na loja)</span>
            <textarea rows={3} maxLength={300} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex.: Velas para oração, novenas e momentos de fé." />
          </label>
          <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Mostrar na loja</label>
          {initial.name && f.name.trim() && f.name.trim() !== initial.name && (
            <p className="muted small">Ao salvar, todas as velas de "{initial.name}" passam para "{f.name.trim()}".</p>
          )}
        </div>
        <div>
          <span className="field-label">Foto da coleção (opcional)</span>
          {f.image?.url && (
            <div className="video-preview">
              <img src={f.image.url} alt="" />
              <button type="button" className="link-muted" onClick={() => setF({ ...f, image: null })}>Remover foto</button>
            </div>
          )}
          <MediaUploader folder="site/colecoes" accept="image/*" multiple={false} label={f.image ? 'Trocar foto' : 'Enviar foto'} spec={MEDIA_SPECS.collection} onUploaded={({ url, path }) => setF((s) => ({ ...s, image: { url, path } }))} />
          <p className="muted small">Sem foto, usamos a foto da primeira vela da coleção.</p>
        </div>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-dark" disabled={busy}>{busy ? 'Salvando…' : 'Salvar coleção'}</button>
      </div>
    </form>
  );
}
