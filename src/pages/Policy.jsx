import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { POLICIES, policyText, usePolicyTexts, useStoreInfo } from '../lib/store';
import RichText from '../components/RichText';

/** Páginas de políticas: /politicas/trocas-e-devolucoes, /envio-e-prazos, /privacidade, /termos-de-uso */
export default function Policy() {
  const { slug } = useParams();
  const policy = POLICIES.find((p) => p.slug === slug);
  const texts = usePolicyTexts();
  const info = useStoreInfo();

  useEffect(() => {
    if (policy) document.title = `${policy.title} · ${info.name}`;
    return () => { document.title = `${info.name} · Velas Aromáticas Artesanais`; };
  }, [policy, info.name]);

  if (!policy) return <Navigate to="/politicas/trocas-e-devolucoes" replace />;
  const updated = texts[policy.key]?.updatedAt?.seconds;

  return (
    <div className="container page policy-page">
      <nav className="policy-nav" aria-label="Políticas da loja">
        {POLICIES.map((p) => (
          <Link key={p.slug} to={`/politicas/${p.slug}`} className={p.slug === slug ? 'active' : ''}>{p.title}</Link>
        ))}
      </nav>
      <article className="policy-body">
        <h1 className="h1">{policy.title}</h1>
        {updated && <p className="muted small">Atualizada em {new Date(updated * 1000).toLocaleDateString('pt-BR')}</p>}
        <RichText text={policyText(policy.key, texts, info)} />
      </article>
    </div>
  );
}
