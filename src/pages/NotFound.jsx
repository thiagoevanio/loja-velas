import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container page center">
      <p className="eyebrow">Erro 404</p>
      <h1 className="h1">Esta página se apagou.</h1>
      <Link to="/" className="btn btn-outline">Voltar ao início</Link>
    </div>
  );
}
