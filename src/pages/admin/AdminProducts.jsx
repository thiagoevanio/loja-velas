import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, isFirebaseReady, removeFile } from '../../firebase';
import { useProducts } from '../../lib/data';
import { money } from '../../lib/format';
import { priceInfo, round2 } from '../../lib/pricing';
import MediaUploader, { MEDIA_SPECS } from '../../components/MediaUploader';
import ProductMedia from '../../components/ProductMedia';
import { Icon } from '../../components/Icon';
import { COLECAO_INICIAL, cadastrarColecaoInicial } from '../../lib/colecaoInicial';
import { useCollections } from '../../lib/collections';
import { useAlertCounts } from '../../lib/favorites';
import { Link } from 'react-router-dom';

const DEMO_NOTICE = 'Modo demonstração: as velas de exemplo não podem ser alteradas. Configure o Firebase para cadastrar as suas.';

const EMPTY = {
  name: '',
  collection: '',
  price: '',
  compareAtPrice: null,
  stock: 10,
  size: '220 g',
  burnTime: '50 h',
  shipWeight: 0.45,
  shipWidth: 10,
  shipHeight: 12,
  shipLength: 10,
  color: '#F2B544',
  description: '',
  notes: { top: '', heart: '', base: '' },
  images: [],
  video: null,
  variants: [],
  active: true,
  featured: false,
};

export default function AdminProducts() {
  const { products, loading } = useProducts({ all: true });
  const waiting = useAlertCounts();
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');
  const nomes = new Set(products.map((p) => p.name.trim().toLowerCase()));
  const faltam = COLECAO_INICIAL.filter((p) => !nomes.has(p.name.toLowerCase())).length;

  const seed = async () => {
    if (!isFirebaseReady) { window.alert(DEMO_NOTICE); return; }
    setSeeding(true);
    setSeedMsg('');
    try {
      const n = await cadastrarColecaoInicial(products);
      setSeedMsg(n ? `${n} velas cadastradas. Você pode editar nome, preço e estoque de cada uma.` : 'Todas as velas da coleção inicial já estavam cadastradas.');
    } catch {
      setSeedMsg('Não foi possível cadastrar. Confira se você entrou com a conta de administrador.');
    } finally {
      setSeeding(false);
    }
  };

  if (editing) return <ProductForm initial={editing === 'new' ? EMPTY : editing} onClose={() => setEditing(null)} />;

  const remove = async (p) => {
    if (!isFirebaseReady) {
      window.alert(DEMO_NOTICE);
      return;
    }
    if (!window.confirm(`Excluir "${p.name}"? As fotos e o vídeo também serão apagados. Esta ação não pode ser desfeita.`)) return;
    await Promise.all([...(p.images || []).map((i) => removeFile(i.path)), removeFile(p.video?.path)]);
    await deleteDoc(doc(db, 'products', p.id));
  };

  return (
    <div>
      <header className="admin-head">
        <h1 className="h2">Produtos</h1>
        <button className="btn btn-dark" onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Nova vela</button>
      </header>

      {!loading && isFirebaseReady && faltam > 0 && (
        <div className="panel seed-panel">
          <div>
            <h3 className="h3">Coleção inicial pronta</h3>
            <p className="muted">{faltam} velas com fotos, descrição e notas olfativas: {COLECAO_INICIAL.map((p) => p.name).join(', ')}. Depois é só ajustar preço e estoque.</p>
          </div>
          <button className="btn btn-dark" onClick={seed} disabled={seeding}>{seeding ? 'Cadastrando…' : `Cadastrar ${faltam} velas`}</button>
        </div>
      )}
      {seedMsg && <p className="form-msg" role="status" style={{ marginBottom: 16 }}>{seedMsg}</p>}

      {loading ? (
        <div className="page-loading"><span className="spinner" /></div>
      ) : !products.length ? (
        <div className="panel center">
          <p className="serif-lg">Nenhum produto cadastrado.</p>
          <p className="muted">Cadastre sua primeira vela com fotos e vídeo.</p>
          <button className="btn btn-outline" onClick={() => setEditing('new')}>Cadastrar vela</button>
        </div>
      ) : (
        <div className="admin-products">
          {products.map((p) => (
            <div key={p.id} className="admin-product">
              <ProductMedia product={p} />
              <div className="admin-product-info">
                <strong>{p.name}</strong>
                <span className="muted small">{p.collection || 'Sem coleção'} · {p.stock} em estoque{p.variants?.length ? ` · ${p.variants.length} tamanhos` : ''}</span>
                {waiting[p.id] > 0 && <span className="small waiting-flag">🔔 {waiting[p.id]} {waiting[p.id] === 1 ? 'pessoa esperando' : 'pessoas esperando'} esta vela voltar</span>}
                <span>
                  {priceInfo(p).old && <s className="muted">{money(priceInfo(p).old)}</s>} {money(p.price)}
                  {priceInfo(p).off > 0 && <span className="sale-badge sale-badge-inline">-{priceInfo(p).off}%</span>}
                </span>
                <div className="tags">
                  {p.active === false && <span className="status status-cancelado">Oculto</span>}
                  {p.featured && <span className="status status-pago">Destaque</span>}
                  {p.video && <span className="status">Vídeo</span>}
                </div>
              </div>
              <div className="admin-product-actions">
                <button className="icon-btn" onClick={() => setEditing(p)} aria-label="Editar"><Icon name="edit" size={18} /></button>
                <button className="icon-btn" onClick={() => remove(p)} aria-label="Excluir"><Icon name="trash" size={18} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductForm({ initial, onClose }) {
  const [f, setF] = useState(() => {
    const br = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','));
    const base = {
      ...EMPTY,
      ...initial,
      notes: { ...EMPTY.notes, ...(initial.notes || {}) },
      variants: (Array.isArray(initial.variants) ? initial.variants : []).map((v) => ({ ...v, price: br(v.price), compareAtPrice: br(v.compareAtPrice), weight: br(v.weight) })),
    };
    const { old } = priceInfo(initial);
    // No formulário: price = preço normal; salePrice = preço com desconto (vazio = sem promoção).
    return old ? { ...base, price: String(old).replace('.', ','), salePrice: String(initial.price).replace('.', ',') } : { ...base, price: initial.price === '' ? '' : String(initial.price ?? '').replace('.', ','), salePrice: '' };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isNew = !initial.id;

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setNote = (k) => (e) => setF((s) => ({ ...s, notes: { ...s.notes, [k]: e.target.value } }));

  // Arquivos removidos só são apagados do Storage quando a vela é salva.
  const [removed, setRemoved] = useState([]);
  const removeImage = (img) => {
    setF((s) => ({ ...s, images: s.images.filter((i) => i !== img) }));
    if (img.path) setRemoved((r) => [...r, img.path]);
  };
  const moveImage = (idx, dir) =>
    setF((s) => {
      const imgs = [...s.images];
      const j = idx + dir;
      if (j < 0 || j >= imgs.length) return s;
      [imgs[idx], imgs[j]] = [imgs[j], imgs[idx]];
      return { ...s, images: imgs };
    });

  // Aceita "119,90", "1.119,90" e "119.90".
  const toNum = (v) => {
    const t = String(v ?? '').trim();
    return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) || 0;
  };
  const base = toNum(f.price);
  const sale = toNum(f.salePrice);
  const off = base > 0 && sale > 0 && sale < base ? Math.round((1 - sale / base) * 100) : 0;
  const applyOff = (pct) =>
    setF((s) => ({ ...s, salePrice: pct > 0 && base > 0 ? round2(base * (1 - pct / 100)).toFixed(2).replace('.', ',') : '' }));

  const save = async (e) => {
    e.preventDefault();
    if (!isFirebaseReady) {
      setError(DEMO_NOTICE);
      return;
    }
    let pricing = sale > 0 && sale < base ? { price: round2(sale), compareAtPrice: round2(base) } : { price: round2(base), compareAtPrice: null };
    let stock = Number(f.stock) || 0;
    let variants = [];
    if (f.variants.length) {
      // Vela com tamanhos: cada tamanho tem preço e estoque; a vitrine mostra "a partir de" o menor preço.
      variants = f.variants.map((v) => {
        const p = toNum(v.price);
        const old = toNum(v.compareAtPrice);
        return {
          id: v.id,
          label: String(v.label || '').trim().slice(0, 40),
          price: round2(p),
          compareAtPrice: old > p ? round2(old) : null,
          stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
          weight: toNum(v.weight) > 0 ? toNum(v.weight) : null,
        };
      });
      if (variants.some((v) => !v.label || !(v.price > 0))) {
        setError('Cada tamanho precisa de nome (ex.: 200 g) e preço.');
        return;
      }
      const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a));
      pricing = { price: cheapest.price, compareAtPrice: cheapest.compareAtPrice };
      stock = variants.reduce((s, v) => s + v.stock, 0);
    }
    if (!(pricing.price > 0)) {
      setError('Informe o preço da vela.');
      return;
    }
    setSaving(true);
    setError('');
    const data = {
      name: f.name.trim(),
      collection: f.collection.trim(),
      ...pricing,
      variants,
      stock,
      size: f.size.trim(),
      burnTime: f.burnTime.trim(),
      shipWeight: Number(String(f.shipWeight).replace(',', '.')) || 0.45,
      shipWidth: Number(f.shipWidth) || 10,
      shipHeight: Number(f.shipHeight) || 12,
      shipLength: Number(f.shipLength) || 10,
      color: f.color,
      description: f.description.trim(),
      notes: f.notes,
      images: f.images,
      video: f.video || null,
      active: f.active,
      featured: f.featured,
      updatedAt: serverTimestamp(),
    };
    try {
      if (isNew) await addDoc(collection(db, 'products'), { ...data, createdAt: serverTimestamp() });
      else await updateDoc(doc(db, 'products', initial.id), data);
      removed.forEach((p) => removeFile(p).catch(() => {}));
      onClose();
    } catch {
      setError('Não foi possível salvar. Verifique sua conexão e as regras do Firebase.');
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={save}>
      <header className="admin-head">
        <button type="button" className="link-back" onClick={onClose}><Icon name="back" size={16} /> Produtos</button>
        <h1 className="h2">{isNew ? 'Nova vela' : `Editar: ${initial.name}`}</h1>
      </header>

      <div className="admin-cols">
        <div>
          <fieldset>
            <legend>Informações</legend>
            <label className="field"><span>Nome</span><input required value={f.name} onChange={set('name')} placeholder="Lavanda & Baunilha" /></label>
            <div className="field-row">
              <CollectionSelect value={f.collection} onChange={set('collection')} />
              {!f.variants.length && (
                <label className="field small-field"><span>Estoque</span><input type="number" min="0" value={f.stock} onChange={set('stock')} /></label>
              )}
            </div>
            {!f.variants.length && <PriceFields f={f} set={set} base={base} sale={sale} off={off} applyOff={applyOff} />}
            <VariantsEditor variants={f.variants} onChange={(variants) => setF((s) => ({ ...s, variants }))} basePrice={f.price} baseStock={f.stock} />
            <label className="field"><span>Descrição</span><textarea rows={4} value={f.description} onChange={set('description')} /></label>
            <div className="field-row">
              <label className="field grow"><span>Peso</span><input value={f.size} onChange={set('size')} /></label>
              <label className="field grow"><span>Tempo de queima</span><input value={f.burnTime} onChange={set('burnTime')} /></label>
              <label className="field small-field"><span>Cor da cera</span><input type="color" value={f.color} onChange={set('color')} /></label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Notas olfativas</legend>
            <div className="field-row">
              <label className="field grow"><span>Topo</span><input value={f.notes.top} onChange={setNote('top')} /></label>
              <label className="field grow"><span>Coração</span><input value={f.notes.heart} onChange={setNote('heart')} /></label>
              <label className="field grow"><span>Fundo</span><input value={f.notes.base} onChange={setNote('base')} /></label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Embalagem para o frete</legend>
            <p className="muted small">Peso e caixa da vela <strong>já embalada</strong>. São usados para calcular PAC e SEDEX.</p>
            <div className="field-row pack-row">
              <label className="field grow"><span>Peso (kg)</span><input inputMode="decimal" value={f.shipWeight} onChange={set('shipWeight')} placeholder="0,45" /></label>
              <label className="field grow"><span>Largura (cm)</span><input type="number" min="1" value={f.shipWidth} onChange={set('shipWidth')} /></label>
              <label className="field grow"><span>Altura (cm)</span><input type="number" min="1" value={f.shipHeight} onChange={set('shipHeight')} /></label>
              <label className="field grow"><span>Compr. (cm)</span><input type="number" min="1" value={f.shipLength} onChange={set('shipLength')} /></label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Visibilidade</legend>
            <label className="check"><input type="checkbox" checked={f.active} onChange={set('active')} /> Visível na loja</label>
            <label className="check"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Destaque na página inicial</label>
          </fieldset>
        </div>

        <div>
          <fieldset>
            <legend>Fotos</legend>
            <p className="muted small">A primeira foto é a capa. Use as setas para reordenar.</p>
            {f.images.length > 0 && (
              <div className="thumb-grid">
                {f.images.map((img, i) => (
                  <div key={img.path || img.url} className="thumb">
                    <img src={img.url} alt="" />
                    {i === 0 && <span className="thumb-cover">Capa</span>}
                    <div className="thumb-actions">
                      <button type="button" onClick={() => moveImage(i, -1)} aria-label="Mover para esquerda">‹</button>
                      <button type="button" onClick={() => removeImage(img)} aria-label="Remover"><Icon name="trash" size={14} /></button>
                      <button type="button" onClick={() => moveImage(i, 1)} aria-label="Mover para direita">›</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <MediaUploader
              folder="products/images"
              accept="image/*"
              spec={MEDIA_SPECS.product}
              onUploaded={({ url, path }) => setF((s) => ({ ...s, images: [...s.images, { url, path }] }))}
            />
          </fieldset>

          <fieldset>
            <legend>Vídeo</legend>
            {f.video ? (
              <div className="video-preview">
                <video src={f.video.url} controls muted />
                <button type="button" className="link-muted" onClick={() => { setRemoved((r) => [...r, f.video.path]); setF((s) => ({ ...s, video: null })); }}>
                  Remover vídeo
                </button>
              </div>
            ) : (
              <MediaUploader
                folder="products/videos"
                accept="video/*"
                multiple={false}
                label="Enviar vídeo"
                spec={MEDIA_SPECS.productVideo}
                onUploaded={({ url, path }) => setF((s) => ({ ...s, video: { url, path } }))}
              />
            )}
          </fieldset>
        </div>
      </div>

      <div className="form-actions sticky-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn btn-dark" disabled={saving}>{saving ? 'Salvando…' : 'Salvar vela'}</button>
        {error && <p className="error">{error}</p>}
      </div>
    </form>
  );
}

const QUICK_OFF = [10, 15, 20, 30];

/** Preço normal + promoção. O preço antigo aparece riscado na loja com o selo de % off. */
function PriceFields({ f, set, base, sale, off, applyOff }) {
  const invalid = sale > 0 && sale >= base;
  return (
    <div className="price-box">
      <div className="field-row">
        <label className="field grow">
          <span>Preço normal (R$)</span>
          <input required inputMode="decimal" value={f.price} onChange={set('price')} placeholder="119,00" />
        </label>
        <label className="field grow">
          <span>Preço com desconto (R$)</span>
          <input inputMode="decimal" value={f.salePrice} onChange={set('salePrice')} placeholder="vazio = sem promoção" />
        </label>
      </div>
      <div className="off-chips" role="group" aria-label="Aplicar desconto">
        <span className="muted small">Desconto rápido:</span>
        {QUICK_OFF.map((p) => (
          <button key={p} type="button" className={`chip ${off === p ? 'active' : ''}`} onClick={() => applyOff(p)} disabled={!base}>-{p}%</button>
        ))}
        <button type="button" className={`chip ${!off ? 'active' : ''}`} onClick={() => applyOff(0)}>Sem desconto</button>
      </div>
      {invalid && <p className="error small">O preço com desconto precisa ser menor que o preço normal.</p>}
      {base > 0 && (
        <div className="price-preview">
          <span className="muted small">Como aparece na loja:</span>
          <div>
            {off > 0 && <span className="sale-badge sale-badge-inline">-{off}%</span>}
            {off > 0 && <s className="price-old">{money(base)}</s>}
            <strong className="price-now">{money(off > 0 ? sale : base)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

/** Escolha da coleção (as coleções são cadastradas em Painel → Coleções). */
function CollectionSelect({ value, onChange }) {
  const { collections } = useCollections({ all: true });
  const known = collections.some((c) => c.name === value);
  return (
    <label className="field grow">
      <span>Coleção · <Link to="/admin/colecoes" className="link-muted">editar coleções</Link></span>
      <select value={value || ''} onChange={onChange}>
        <option value="">Sem coleção</option>
        {collections.map((c) => <option key={c.id} value={c.name}>{c.name}{c.active === false ? ' (escondida)' : ''}</option>)}
        {value && !known && <option value={value}>{value}</option>}
      </select>
    </label>
  );
}

const newVariantId = () => `v${Math.random().toString(36).slice(2, 8)}`;

/** Tamanhos da mesma vela (ex.: 200 g e 400 g), cada um com preço e estoque. */
function VariantsEditor({ variants, onChange, basePrice, baseStock }) {
  const set = (i, k, val) => onChange(variants.map((v, j) => (j === i ? { ...v, [k]: val } : v)));
  const add = () =>
    onChange([
      ...variants,
      variants.length
        ? { id: newVariantId(), label: '', price: '', compareAtPrice: '', stock: 0, weight: '' }
        : { id: newVariantId(), label: '', price: basePrice || '', compareAtPrice: '', stock: Number(baseStock) || 0, weight: '' },
    ]);
  const remove = (i) => onChange(variants.filter((_, j) => j !== i));

  if (!variants.length) {
    return (
      <div className="variants-off">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => { add(); }}>+ Vender em tamanhos (200 g, 400 g…)</button>
        <span className="muted small">Cada tamanho com preço e estoque próprios. Na loja aparece “a partir de”.</span>
      </div>
    );
  }
  return (
    <div className="variants-box">
      <div className="variants-head">
        <strong>Tamanhos</strong>
        <span className="muted small">O preço e o estoque da vela passam a ser os de cada tamanho.</span>
      </div>
      <div className="variants-grid variants-labels" aria-hidden="true">
        <span>Tamanho</span><span>Preço (R$)</span><span>Preço riscado</span><span>Estoque</span><span>Peso kg</span><span />
      </div>
      {variants.map((v, i) => (
        <div key={v.id} className="variants-grid">
          <input aria-label="Tamanho" value={v.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder="200 g" maxLength={40} />
          <input aria-label="Preço" inputMode="decimal" value={v.price} onChange={(e) => set(i, 'price', e.target.value)} placeholder="74,90" />
          <input aria-label="Preço riscado (opcional)" inputMode="decimal" value={v.compareAtPrice || ''} onChange={(e) => set(i, 'compareAtPrice', e.target.value)} placeholder="opcional" />
          <input aria-label="Estoque" type="number" min="0" value={v.stock} onChange={(e) => set(i, 'stock', e.target.value)} />
          <input aria-label="Peso com embalagem (kg)" inputMode="decimal" value={v.weight || ''} onChange={(e) => set(i, 'weight', e.target.value)} placeholder="0,45" />
          <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label="Remover tamanho"><Icon name="trash" size={16} /></button>
        </div>
      ))}
      <div className="variants-foot">
        <button type="button" className="link-muted" onClick={add}>+ Adicionar tamanho</button>
        <span className="muted small">Peso vazio = usa o peso da embalagem abaixo. Remova todos para voltar a um preço só.</span>
      </div>
    </div>
  );
}
