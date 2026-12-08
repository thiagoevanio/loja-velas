import { Link } from 'react-router-dom';
import CandleArt from '../components/CandleArt';
import { useSettings } from '../lib/data';
import { ABOUT_DEFAULTS } from '../lib/demo';

/** Página "Conheça o atelier" — textos e fotos vêm do painel (Atelier). */
export default function About() {
  const settings = useSettings();
  const title = settings.aboutTitle?.trim() || ABOUT_DEFAULTS.aboutTitle;
  const text = settings.aboutText?.trim() || ABOUT_DEFAULTS.aboutText;
  const media = settings.aboutMedia?.url ? settings.aboutMedia : null;
  const gallery = (settings.aboutGallery || []).filter((g) => g?.url);
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="container page">
      <header className="page-head">
        <h1 className="h1">{title.split('\n').map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)}</h1>
      </header>
      <div className="story-grid about">
        <div className="story-art">
          {media?.type === 'video' ? (
            <video src={media.url} autoPlay muted loop playsInline />
          ) : media ? (
            <img src={media.url} alt="Nosso atelier" />
          ) : (
            <CandleArt color="#F7B79A" />
          )}
        </div>
        <div className="story-text">
          {paragraphs.map((p, i) => (
            <p key={i}>{p.split('\n').map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>
          ))}
          <Link to="/loja" className="btn btn-dark">Ver a coleção</Link>
        </div>
      </div>

      {gallery.length > 0 && (
        <div className={`about-gallery n${Math.min(gallery.length, 4)}`}>
          {gallery.map((g) => (
            <figure key={g.path || g.url}>
              <img src={g.url} alt="" loading="lazy" />
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
