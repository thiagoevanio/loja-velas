import { useRef, useState } from 'react';
import { isFirebaseReady, uploadFile } from '../firebase';
import { Icon } from './Icon';

const MAX_MB = 100;

/** Tamanhos recomendados para cada lugar do site. */
export const MEDIA_SPECS = {
  hero: {
    image: { w: 1920, h: 1080, min: 1280, shape: 'horizontal', format: 'JPG ou WEBP, até 1 MB' },
    video: { w: 1920, h: 1080, min: 1280, shape: 'horizontal', format: 'MP4, 5 a 15 segundos, sem som, até 20 MB', maxSeconds: 20, maxMb: 20 },
    tip: 'A capa ocupa a tela toda. No celular as laterais são cortadas: deixe a vela no centro e o lado esquerdo mais limpo, porque o texto fica ali.',
  },
  product: {
    image: { w: 1200, h: 1200, min: 800, shape: 'quadrada', format: 'JPG ou WEBP, fundo limpo' },
    tip: 'A 1ª foto é a capa da vela na loja. Use todas no mesmo formato para a vitrine ficar alinhada.',
  },
  about: {
    image: { w: 1200, h: 1500, min: 800, shape: 'em pé', format: 'JPG ou WEBP' },
    video: { w: 1080, h: 1350, min: 720, shape: 'em pé', format: 'MP4, até 20 segundos, sem som, até 30 MB', maxSeconds: 20, maxMb: 30 },
    tip: 'Uma foto do ateliê, das suas mãos fazendo as velas ou de você. Foto em pé fica do lado do texto.',
  },
  aboutGallery: {
    image: { w: 1200, h: 1200, min: 800, shape: 'quadrada', format: 'JPG ou WEBP' },
    tip: 'Aparecem em quadrados embaixo do texto. Você pode enviar várias de uma vez.',
  },
  collection: {
    image: { w: 900, h: 1200, min: 700, shape: 'em pé', format: 'JPG ou WEBP' },
    tip: 'Aparece no cartão da coleção na página inicial. O nome fica escrito em cima, no canto de cima.',
  },
  productVideo: {
    video: { w: 1080, h: 1350, min: 720, shape: 'em pé', format: 'MP4, até 30 segundos, até 50 MB', maxSeconds: 30, maxMb: 50 },
    tip: 'Pode gravar em pé no celular; a página da vela mostra o vídeo nesse formato.',
  },
};

const ratioText = (w, h) => {
  const g = (a, b) => (b ? g(b, a % b) : a);
  const d = g(w, h);
  return `${w / d}:${h / d}`;
};

/** Lê largura, altura e duração do arquivo no próprio navegador. */
function readDims(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
    if (file.type.startsWith('video')) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => done({ w: v.videoWidth, h: v.videoHeight, seconds: v.duration });
      v.onerror = () => done(null);
      v.src = url;
    } else {
      const img = new Image();
      img.onload = () => done({ w: img.naturalWidth, h: img.naturalHeight });
      img.onerror = () => done(null);
      img.src = url;
    }
  });
}

/** Avisos (não bloqueiam o envio) quando o arquivo foge do tamanho recomendado. */
function checkFile(file, dims, spec) {
  const kind = file.type.startsWith('video') ? 'video' : 'image';
  const s = spec?.[kind];
  if (!s || !dims?.w) return [];
  const notes = [];
  const want = s.w / s.h;
  const got = dims.w / dims.h;
  if (Math.abs(got - want) / want > 0.12) {
    const gotShape = got > 1.05 ? 'deitado' : got < 0.95 ? 'em pé' : 'quadrado';
    notes.push(`está ${gotShape} (${dims.w}×${dims.h}); o ideal é ${s.shape}, ${s.w}×${s.h}. Vai aparecer cortado.`);
  }
  if (Math.max(dims.w, dims.h) < s.min) {
    notes.push(`está pequeno (${dims.w}×${dims.h}) e pode ficar embaçado. Use pelo menos ${s.min} px no lado maior.`);
  }
  if (s.maxSeconds && dims.seconds > s.maxSeconds + 0.5) {
    notes.push(`tem ${Math.round(dims.seconds)} segundos; o ideal é até ${s.maxSeconds}.`);
  }
  if (s.maxMb && file.size > s.maxMb * 1024 * 1024) {
    notes.push(`tem ${Math.round(file.size / 1024 / 1024)} MB e vai demorar para abrir no celular. O ideal é até ${s.maxMb} MB.`);
  }
  return notes;
}

function SpecGuide({ spec, accept }) {
  const rows = ['image', 'video'].filter((k) => spec[k] && accept.includes(k));
  const first = spec[rows[0]];
  const wide = first.w >= first.h;
  return (
    <div className="media-spec">
      <div className={`media-spec-shape ${wide ? 'wide' : 'tall'}`} style={{ aspectRatio: `${first.w} / ${first.h}` }}>
        <span>{ratioText(first.w, first.h)}</span>
      </div>
      <div className="media-spec-text">
        {rows.map((k) => (
          <p key={k}>
            <strong>{k === 'video' ? 'Vídeo' : 'Foto'}: {spec[k].w} × {spec[k].h} px</strong>
            <span className="muted"> · {spec[k].shape} ({ratioText(spec[k].w, spec[k].h)}) · {spec[k].format}</span>
          </p>
        ))}
        {spec.tip && <p className="muted small">{spec.tip}</p>}
      </div>
    </div>
  );
}

/**
 * Envia arquivos ao Firebase Storage.
 * accept: 'image/*' | 'video/*' | 'image/*,video/*'
 * spec: um item de MEDIA_SPECS (mostra o tamanho certo e avisa quando foge dele).
 * onUploaded({ url, path, type, width, height }) é chamado para cada arquivo enviado.
 */
export default function MediaUploader({ folder, accept = 'image/*', multiple = true, onUploaded, label = 'Enviar fotos', spec }) {
  const input = useRef(null);
  const [uploads, setUploads] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [drag, setDrag] = useState(false);

  const handle = async (files) => {
    if (!isFirebaseReady) {
      setUploads([{ key: 'demo', name: 'Modo demonstração', error: 'O envio de fotos e vídeos funciona depois de configurar o Firebase.' }]);
      return;
    }
    setWarnings([]);
    for (const file of Array.from(files)) {
      const key = `${file.name}-${Date.now()}`;
      if (file.size > MAX_MB * 1024 * 1024) {
        setUploads((u) => [...u, { key, name: file.name, error: `Maior que ${MAX_MB} MB` }]);
        continue;
      }
      const dims = await readDims(file);
      const notes = checkFile(file, dims, spec);
      setUploads((u) => [...u, { key, name: file.name, progress: 0 }]);
      try {
        const res = await uploadFile(file, folder, (p) =>
          setUploads((u) => u.map((x) => (x.key === key ? { ...x, progress: p } : x))),
        );
        onUploaded({ ...res, type: file.type.startsWith('video') ? 'video' : 'image', ...(dims?.w ? { width: dims.w, height: dims.h } : {}) });
        setUploads((u) => u.filter((x) => x.key !== key));
        if (notes.length) setWarnings((w) => [...w, { key, name: file.name, notes }]);
      } catch {
        setUploads((u) => u.map((x) => (x.key === key ? { ...x, error: 'Falha no envio' } : x)));
      }
    }
  };

  return (
    <div>
      {spec && <SpecGuide spec={spec} accept={accept} />}
      <button
        type="button"
        className={`dropzone ${drag ? 'drag' : ''}`}
        onClick={() => input.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
      >
        <Icon name="upload" />
        <span>{label}</span>
        <small>Clique ou arraste aqui · até {MAX_MB} MB</small>
      </button>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { handle(e.target.files); e.target.value = ''; }} />
      {uploads.map((u) => (
        <div key={u.key} className="upload-row">
          <span>{u.name}</span>
          {u.error ? <span className="error">{u.error}</span> : <progress max="1" value={u.progress} />}
        </div>
      ))}
      {warnings.map((w) => (
        <div key={w.key} className="media-warn" role="status">
          <Icon name="alert" size={16} />
          <div>
            <strong>Enviado, mas confira: “{w.name}”</strong>
            <ul>{w.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            <button type="button" className="link-muted" onClick={() => setWarnings((all) => all.filter((x) => x.key !== w.key))}>Ok, entendi</button>
          </div>
        </div>
      ))}
    </div>
  );
}
