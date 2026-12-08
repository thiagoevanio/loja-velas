import { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady, removeFile } from '../../firebase';
import { useSettings } from '../../lib/data';
import { ABOUT_DEFAULTS } from '../../lib/demo';
import MediaUploader, { MEDIA_SPECS } from '../../components/MediaUploader';
import { Icon } from '../../components/Icon';

const MAX_GALLERY = 8;

/** Painel → Atelier: edita a página "Conheça o atelier". */
export default function AdminAbout() {
  const settings = useSettings();
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const latest = useRef(null);
  latest.current = f;

  useEffect(() => {
    setF((cur) => cur || {
      aboutTitle: settings.aboutTitle || ABOUT_DEFAULTS.aboutTitle,
      aboutText: settings.aboutText || ABOUT_DEFAULTS.aboutText,
      aboutMedia: settings.aboutMedia || null,
      aboutGallery: settings.aboutGallery || [],
    });
  }, [settings]);

  if (!f) return <div className="page-loading"><span className="spinner" /></div>;

  const save = async (next = f, note = 'Alterações salvas. Já aparecem no site.') => {
    if (!isFirebaseReady) {
      setMsg('Modo demonstração: nada é salvo.');
      return;
    }
    setSaving(true);
    setMsg('');
    try {
      await setDoc(doc(db, 'settings', 'site'), {
        aboutTitle: next.aboutTitle.trim(),
        aboutText: next.aboutText.trim(),
        aboutMedia: next.aboutMedia || null,
        aboutGallery: next.aboutGallery,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setMsg(note);
    } catch {
      setMsg('Não foi possível salvar. Confira sua conexão.');
    } finally {
      setSaving(false);
    }
  };

  // Fotos são salvas na hora, para não se perderem se a página for fechada.
  const update = (patch, note) => {
    const next = { ...f, ...patch };
    setF(next);
    save(next, note);
  };

  const setMain = (media) => {
    if (f.aboutMedia?.path) removeFile(f.aboutMedia.path).catch(() => {});
    update({ aboutMedia: media }, media ? 'Foto principal trocada.' : 'Foto principal removida.');
  };
  // Várias fotos podem chegar seguidas: usa sempre a versão mais recente.
  const addGallery = ({ url, path }) => {
    const cur = latest.current;
    const next = { ...cur, aboutGallery: [...cur.aboutGallery, { url, path }].slice(0, MAX_GALLERY) };
    latest.current = next;
    setF(next);
    save(next, 'Foto adicionada à galeria.');
  };
  const removeGallery = (g) => {
    if (g.path) removeFile(g.path).catch(() => {});
    update({ aboutGallery: f.aboutGallery.filter((x) => x !== g) }, 'Foto removida.');
  };
  const moveGallery = (i, dir) => {
    const list = [...f.aboutGallery];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    update({ aboutGallery: list }, 'Ordem das fotos salva.');
  };

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <header className="admin-head">
        <h1 className="h2">Página do atelier</h1>
        <a href="/sobre" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><Icon name="external" size={16} /> Ver no site</a>
      </header>

      <div className="admin-cols">
        <fieldset>
          <legend>Textos</legend>
          <label className="field">
            <span>Título (use Enter para quebrar linha)</span>
            <textarea rows={2} value={f.aboutTitle} onChange={(e) => setF({ ...f, aboutTitle: e.target.value })} />
          </label>
          <label className="field">
            <span>História do atelier</span>
            <textarea rows={12} value={f.aboutText} onChange={(e) => setF({ ...f, aboutText: e.target.value })} />
          </label>
          <p className="muted small" style={{ marginTop: -8 }}>Deixe uma linha em branco entre os parágrafos.</p>
          <div className="form-actions">
            <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar textos'}</button>
            <button type="button" className="link-muted" onClick={() => setF({ ...f, ...ABOUT_DEFAULTS })}>Voltar ao texto original</button>
          </div>
          {msg && <p className="form-msg" role="status">{msg}</p>}
        </fieldset>

        <div>
          <fieldset>
            <legend>Foto principal</legend>
            {f.aboutMedia?.url && (
              <div className="video-preview about-preview">
                {f.aboutMedia.type === 'video' ? <video src={f.aboutMedia.url} muted autoPlay loop playsInline /> : <img src={f.aboutMedia.url} alt="" />}
                <button type="button" className="link-muted" onClick={() => setMain(null)}>Remover e usar ilustração</button>
              </div>
            )}
            <MediaUploader
              folder="site/atelier"
              accept="image/*,video/*"
              multiple={false}
              label={f.aboutMedia ? 'Trocar foto principal' : 'Enviar foto ou vídeo'}
              spec={MEDIA_SPECS.about}
              onUploaded={setMain}
            />
          </fieldset>

          <fieldset>
            <legend>Galeria (opcional)</legend>
            <p className="muted small">Fotos do ateliê, do processo, das embalagens… Aparecem embaixo do texto. Até {MAX_GALLERY} fotos.</p>
            {f.aboutGallery.length > 0 && (
              <div className="thumb-grid">
                {f.aboutGallery.map((g, i) => (
                  <div key={g.path || g.url} className="thumb">
                    <img src={g.url} alt="" />
                    <div className="thumb-actions">
                      <button type="button" onClick={() => moveGallery(i, -1)} aria-label="Mover para esquerda">‹</button>
                      <button type="button" onClick={() => removeGallery(g)} aria-label="Remover"><Icon name="trash" size={14} /></button>
                      <button type="button" onClick={() => moveGallery(i, 1)} aria-label="Mover para direita">›</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {f.aboutGallery.length < MAX_GALLERY && (
              <MediaUploader folder="site/atelier" accept="image/*" label="Adicionar fotos" spec={MEDIA_SPECS.aboutGallery} onUploaded={addGallery} />
            )}
          </fieldset>
        </div>
      </div>
    </form>
  );
}
