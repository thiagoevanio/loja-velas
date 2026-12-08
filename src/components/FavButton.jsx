import { useState } from 'react';
import { useFavorites } from '../lib/favorites';
import { Icon } from './Icon';

/** Coração para favoritar a vela. */
export default function FavButton({ productId, className = '', withLabel = false }) {
  const { has, toggle } = useFavorites();
  const [pop, setPop] = useState(false);
  const on = has(productId);
  const click = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setPop(true);
    setTimeout(() => setPop(false), 300);
    try {
      await toggle(productId);
    } catch {
      /* sem conexão: tenta de novo depois */
    }
  };
  return (
    <button type="button" className={`fav-btn ${on ? 'on' : ''} ${pop ? 'pop' : ''} ${className}`} onClick={click} aria-pressed={on} aria-label={on ? 'Tirar dos favoritos' : 'Salvar nos favoritos'}>
      <Icon name="heart" size={20} />
      {withLabel && <span>{on ? 'Nos favoritos' : 'Favoritar'}</span>}
    </button>
  );
}
