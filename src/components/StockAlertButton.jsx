import { Link } from 'react-router-dom';
import { useStockAlert } from '../lib/favorites';
import { Icon } from './Icon';

/** Vela esgotada: "Avise-me quando chegar" (o aviso chega nas mensagens do site). */
export default function StockAlertButton({ product, variant = null }) {
  const { on, toggle, canUse } = useStockAlert(product.id);
  if (!canUse) {
    return (
      <Link to="/entrar" state={{ from: `/produto/${product.id}` }} className="btn btn-outline grow stock-alert">
        <Icon name="bell" size={18} /> Entre para ser avisado quando chegar
      </Link>
    );
  }
  return (
    <button type="button" className={`btn ${on ? 'btn-ghost' : 'btn-outline'} grow stock-alert`} onClick={() => toggle(product, variant).catch(() => {})}>
      <Icon name="bell" size={18} /> {on ? 'Você será avisado · cancelar' : 'Avise-me quando chegar'}
    </button>
  );
}
