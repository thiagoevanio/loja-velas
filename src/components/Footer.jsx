import { Link } from 'react-router-dom';
import { STORE } from '../config';
import { POLICIES, useStoreInfo } from '../lib/store';
import InstallButton from './InstallButton';

export default function Footer() {
  const info = useStoreInfo();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="logo logo-footer">
            <span className="logo-mark">Aroma Suave</span>
            <span className="logo-sub">Velas</span>
          </Link>
          <p className="footer-text">
            {STORE.tagline}. Cera vegetal, pavio de algodão e fragrâncias finas, derramadas à mão em pequenos lotes.
          </p>
          <InstallButton label="Instalar o app da loja" className="btn btn-light btn-sm" />
        </div>
        <div>
          <h4>Loja</h4>
          <Link to="/loja">Todas as velas</Link>
          <Link to="/sobre">O atelier</Link>
          <Link to="/pedidos">Meus pedidos</Link>
          <Link to="/avaliacoes">Minhas avaliações</Link>
        </div>
        <div>
          <h4>Ajuda</h4>
          {POLICIES.map((p) => (
            <Link key={p.slug} to={`/politicas/${p.slug}`}>{p.title}</Link>
          ))}
        </div>
        <div>
          <h4>Atendimento</h4>
          <Link to="/mensagens">Chat com a loja</Link>
          {info.whatsappUrl && <a href={info.whatsappUrl} target="_blank" rel="noreferrer">WhatsApp {info.whatsappLabel}</a>}
          {info.email && <a href={`mailto:${info.email}`}>{info.email}</a>}
          {info.instagramUrl && <a href={info.instagramUrl} target="_blank" rel="noreferrer">Instagram @{info.instagramHandle}</a>}
          {info.hours && <p className="footer-text small">{info.hours}</p>}
          <Link to="/admin" className="footer-owner">Área do dono</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {STORE.name}
          {info.legalName ? ` · ${info.legalName}` : ''}
          {info.document ? ` · ${info.documentLabel} ${info.document}` : ''}
          {info.address ? ` · ${info.address}` : ''}
        </span>
        <span>Acenda com cuidado. Nunca deixe uma vela acesa sem supervisão.</span>
      </div>
    </footer>
  );
}
