import { Link } from 'react-router-dom';
import { useProducts, useSettings } from '../lib/data';
import { collectionLink, mergeCollections, useCollections } from '../lib/collections';
import ProductCard from '../components/ProductCard';
import CandleArt from '../components/CandleArt';
import BenefitsBar from '../components/BenefitsBar';
import { Icon } from '../components/Icon';

const tint = (color, pct) => `color-mix(in srgb, ${color || '#F2B544'} ${pct}%, #ffffff)`;

export default function Home() {
  const { products } = useProducts();
  const settings = useSettings();
  const media = settings.heroMedia?.url ? settings.heroMedia : null;

  const featured = (products.some((p) => p.featured) ? products.filter((p) => p.featured) : products).slice(0, 4);
  const heroProduct = featured[0];

  // Uma "porta de entrada" por coleção, com a cor da primeira vela dela.
  const { collections: registry } = useCollections();
  const collections = mergeCollections(registry, products)
    .filter((c) => c.count > 0)
    .slice(0, 4)
    .map((c) => ({ ...c, image: c.cover }));

  return (
    <>
      <section className={`hero ${media ? 'has-media' : ''}`} style={{ '--hero-bg': tint(heroProduct?.color, 62) }}>
        <div className="hero-content">
          <h1 className="display fade-up d1">
            {settings.heroTitle.split('\n').map((l, i) => <span key={i}>{l}</span>)}
          </h1>
          <p className="lead fade-up d2">{settings.heroSubtitle}</p>
          <div className="hero-actions fade-up d3">
            <Link to="/loja" className="btn btn-dark">Comprar velas <Icon name="arrow" size={18} /></Link>
            <Link to="/sobre" className="btn btn-ghost">Conhecer o atelier</Link>
          </div>
        </div>
        <div className="hero-media">
          {media?.type === 'video' ? (
            <video src={media.url} autoPlay muted loop playsInline />
          ) : media ? (
            <>
              <img className="hero-backdrop" src={media.url} alt="" aria-hidden="true" />
              <img className="hero-photo" src={media.url} alt="" />
            </>
          ) : (
            <div className="hero-art"><CandleArt color={heroProduct?.color} bare /></div>
          )}
        </div>
      </section>

      <BenefitsBar />

      {collections.length > 1 && (
        <section className="section container">
          <div className="section-head">
            <h2 className="h2">Nossas coleções</h2>
            <Link to="/loja" className="link-arrow">Ver todas as velas <Icon name="arrow" size={18} /></Link>
          </div>
          <div className="tiles">
            {collections.map((c) => (
              <Link key={c.id} to={collectionLink(c.name)} className={`tile ${c.image ? 'has-img' : ''}`} style={{ background: tint(c.color, 40) }}>
                <div className="tile-text">
                  <strong>{c.name}</strong>
                  <span>{c.count} {c.count === 1 ? 'vela' : 'velas'}</span>
                </div>
                {c.image ? <img className="tile-img" src={c.image} alt="" /> : <CandleArt color={c.color} bare lit={false} />}
                <span className="tile-go"><Icon name="arrow" size={18} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className={`container ${collections.length > 1 ? 'section-tight' : 'section'}`} style={{ paddingTop: collections.length > 1 ? 0 : undefined }}>
        <div className="section-head">
          <h2 className="h2">As mais pedidas</h2>
          <Link to="/loja" className="link-arrow">Ver loja completa <Icon name="arrow" size={18} /></Link>
        </div>
        {featured.length ? (
          <div className="grid-3">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <p className="empty">Novas velas chegando em breve.</p>
        )}
      </section>

      <section className="dark-block">
        <div className="container">
          <div className="section-head">
            <h2 className="h2">Três hábitos para a sua vela durar até o fim.</h2>
          </div>
          <div className="care">
            <div className="care-item">
              <b>1</b>
              <strong>Primeira queima completa</strong>
              <p>Deixe a cera derreter até as bordas do pote. Isso evita o "túnel" no meio.</p>
            </div>
            <div className="care-item">
              <b>2</b>
              <strong>Pavio sempre aparado</strong>
              <p>Corte em 5 mm antes de acender. A chama fica estável e sem fuligem.</p>
            </div>
            <div className="care-item">
              <b>3</b>
              <strong>Até 4 horas por vez</strong>
              <p>Depois disso, apague, espere esfriar e acenda de novo quando quiser.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="perks">
          <div className="perk"><Icon name="leaf" /><strong>Cera vegetal</strong><p>Soja e coco. Queima limpa, sem parafina.</p></div>
          <div className="perk"><Icon name="hand" /><strong>Feitas à mão</strong><p>Derramadas uma a uma, em lotes pequenos.</p></div>
          <div className="perk"><Icon name="flame" /><strong>Até 50 horas</strong><p>Perfume presente do início ao fim.</p></div>
          <div className="perk"><Icon name="truck" /><strong>Todo o Brasil</strong><p>Embalagem reforçada para chegar inteira.</p></div>
        </div>
      </section>

      <section className="cta-block">
        <h2 className="h2">Presente, casamento ou brinde para a sua empresa?</h2>
        <p className="lead">Montamos kits sob medida. Escreva para a gente e respondemos pessoalmente.</p>
        <Link to="/mensagens" className="btn btn-dark">Falar com o atelier</Link>
      </section>
    </>
  );
}
