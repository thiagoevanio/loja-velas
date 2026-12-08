import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { money } from '../lib/format';
import CandleArt from './CandleArt';
import { Icon } from './Icon';

export default function CartDrawer() {
  const { items, open, setOpen, setQty, remove, subtotal } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  return (
    <>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="drawer-head">
          <h3>Sua sacola</h3>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <p className="serif-lg">Sua sacola está vazia.</p>
            <button className="btn btn-outline" onClick={() => { setOpen(false); navigate('/loja'); }}>
              Explorar velas
            </button>
          </div>
        ) : (
          <>
            <ul className="drawer-items">
              {items.map((i) => (
                <li key={i.key} className="drawer-item">
                  <div className="drawer-thumb">
                    {i.image ? <img src={i.image} alt="" /> : <CandleArt color={i.color} lit={false} />}
                  </div>
                  <div className="drawer-info">
                    <p className="drawer-name">{i.name}</p>
                    {i.size && <p className="muted small">{i.size}</p>}
                    <div className="qty">
                      <button onClick={() => setQty(i.key, i.qty - 1)} aria-label="Diminuir"><Icon name="minus" size={14} /></button>
                      <span>{i.qty}</span>
                      <button onClick={() => setQty(i.key, i.qty + 1)} aria-label="Aumentar"><Icon name="plus" size={14} /></button>
                    </div>
                  </div>
                  <div className="drawer-price">
                    <p>{money(i.price * i.qty)}</p>
                    <button className="link-muted" onClick={() => remove(i.key)}>Remover</button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="drawer-foot">
              <div className="row-between">
                <span>Subtotal</span>
                <strong className="serif-lg">{money(subtotal)}</strong>
              </div>
              <p className="muted small">Frete calculado na finalização.</p>
              <button className="btn btn-dark btn-block" onClick={() => { setOpen(false); navigate('/finalizar'); }}>
                Finalizar compra
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
