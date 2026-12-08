import { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseReady, removeFile } from '../../firebase';
import { useSettings } from '../../lib/data';
import MediaUploader, { MEDIA_SPECS } from '../../components/MediaUploader';

export default function AdminSettings() {
  const settings = useSettings();
  const [f, setF] = useState(settings);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setF(settings);
  }, [settings]);

  const save = async (next = f) => {
    if (!isFirebaseReady) {
      setMsg('Modo demonstração: a alteração não foi salva. Isso funciona depois de configurar o Firebase.');
      return;
    }
    setSaving(true);
    setMsg('');
    try {
      await setDoc(doc(db, 'settings', 'site'), {
        heroTitle: next.heroTitle,
        heroSubtitle: next.heroSubtitle,
        heroMedia: next.heroMedia || null,
        announcement: String(next.announcement || '').trim().slice(0, 140),
        pixDiscount: Math.min(30, Math.max(0, Number(String(next.pixDiscount ?? '').replace(',', '.')) || 0)),
        showInstallments: Math.min(12, Math.max(0, Math.floor(Number(next.showInstallments) || 0))),
        gift: {
          enabled: next.gift?.enabled === true,
          price: Math.max(0, Number(String(next.gift?.price ?? '').replace(',', '.')) || 0),
          description: String(next.gift?.description || '').trim().slice(0, 80),
        },
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setMsg('Alterações salvas.');
    } catch {
      setMsg('Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const setMedia = (media) => {
    if (f.heroMedia?.path) removeFile(f.heroMedia.path).catch(() => {});
    const next = { ...f, heroMedia: media };
    setF(next);
    save(next);
  };

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <header className="admin-head">
        <h1 className="h2">Página inicial e promoções</h1>
      </header>

      <div className="admin-cols">
        <fieldset>
          <legend>Textos de destaque</legend>
          <label className="field">
            <span>Título (use Enter para quebrar linha)</span>
            <textarea rows={2} value={f.heroTitle} onChange={(e) => setF({ ...f, heroTitle: e.target.value })} />
          </label>
          <label className="field">
            <span>Subtítulo</span>
            <textarea rows={3} value={f.heroSubtitle} onChange={(e) => setF({ ...f, heroSubtitle: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar textos'}</button>
            {msg && <p className="form-msg">{msg}</p>}
          </div>
        </fieldset>

        <fieldset>
          <legend>Vendas e promoções</legend>
          <label className="field">
            <span>Aviso no topo do site</span>
            <input maxLength={140} value={f.announcement || ''} onChange={(e) => setF({ ...f, announcement: e.target.value })} placeholder="Ex.: Frete grátis acima de R$ 200 · 5% off no Pix" />
          </label>
          <p className="muted small" style={{ marginTop: -8 }}>Aparece numa faixa preta em cima de todas as páginas. Deixe em branco para esconder.</p>
          <div className="field-row">
            <label className="field grow">
              <span>Desconto no Pix (%)</span>
              <input inputMode="decimal" value={f.pixDiscount ?? ''} onChange={(e) => setF({ ...f, pixDiscount: e.target.value })} placeholder="0 = sem desconto" />
            </label>
            <label className="field grow">
              <span>Mostrar "até Nx sem juros"</span>
              <select value={f.showInstallments || 0} onChange={(e) => setF({ ...f, showInstallments: Number(e.target.value) })}>
                <option value={0}>Não mostrar</option>
                {[2, 3, 4, 5, 6, 10, 12].map((n) => <option key={n} value={n}>Até {n}x sem juros</option>)}
              </select>
            </label>
          </div>
          <p className="muted small" style={{ marginTop: -8 }}>
            O desconto do Pix é aplicado de verdade na cobrança (só nas velas, não no frete), até 30%.
            Só mostre parcelas sem juros se você ativou <strong>parcelamento sem juros</strong> no Mercado Pago
            nas configurações de parcelamento da sua conta; senão o cliente vê juros na hora de pagar.
          </p>
          <div className="form-actions">
            <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar promoções'}</button>
            {msg && <p className="form-msg">{msg}</p>}
          </div>
          <p className="muted small">O desconto de cada vela (preço riscado) fica em <strong>Produtos → editar vela</strong>. Cupons ficam em <strong>Cupons</strong>.</p>

          <h3 className="h3" style={{ marginTop: 20 }}>Presente</h3>
          <label className="check"><input type="checkbox" checked={f.gift?.enabled === true} onChange={(e) => setF({ ...f, gift: { ...(f.gift || {}), enabled: e.target.checked } })} /> Oferecer embalagem de presente na compra</label>
          <div className="field-row">
            <label className="field grow">
              <span>Preço da embalagem (R$)</span>
              <input inputMode="decimal" value={f.gift?.price ?? ''} onChange={(e) => setF({ ...f, gift: { ...(f.gift || {}), price: e.target.value } })} placeholder="0 = grátis" />
            </label>
            <label className="field grow">
              <span>Descrição curta</span>
              <input maxLength={80} value={f.gift?.description || ''} onChange={(e) => setF({ ...f, gift: { ...(f.gift || {}), description: e.target.value } })} placeholder="caixa kraft com laço e fita" />
            </label>
          </div>
          <p className="muted small" style={{ marginTop: -8 }}>O cartão com mensagem é sempre grátis. A mensagem aparece no pedido e na ficha para imprimir.</p>
          <div className="form-actions">
            <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar presente'}</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Imagem ou vídeo de capa</legend>
          {f.heroMedia?.url && (
            <div className="video-preview">
              {f.heroMedia.type === 'video' ? <video src={f.heroMedia.url} muted autoPlay loop playsInline /> : <img src={f.heroMedia.url} alt="" />}
              <button type="button" className="link-muted" onClick={() => setMedia(null)}>Remover e usar ilustração</button>
            </div>
          )}
          <MediaUploader
            folder="site"
            accept="image/*,video/*"
            multiple={false}
            label={f.heroMedia ? 'Trocar capa' : 'Enviar foto ou vídeo'}
            onUploaded={setMedia}
            spec={MEDIA_SPECS.hero}
          />
        </fieldset>
      </div>
    </form>
  );
}
