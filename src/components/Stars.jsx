import { useState } from 'react';
import { RATING_WORDS } from '../lib/reviews';

const STAR = 'M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.36l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93z';

/** Estrelas só de leitura (aceita meia estrela, ex.: 4,5). */
export function Stars({ value = 0, size = 16, className = '' }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className={`stars ${className}`} role="img" aria-label={`${String(v).replace('.', ',')} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, v - (n - 1)));
        return (
          <svg key={n} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
            <path d={STAR} className="star-empty" />
            {fill > 0 && (
              <path d={STAR} className="star-full" style={fill < 1 ? { clipPath: `inset(0 ${Math.round((1 - fill) * 100)}% 0 0)` } : undefined} />
            )}
          </svg>
        );
      })}
    </span>
  );
}

/** Escolher a nota (1 a 5). */
export function StarPicker({ value, onChange, size = 32 }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="star-picker">
      <div className="star-group" role="radiogroup" aria-label="Sua nota" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
          >
            <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
              <path d={STAR} className={n <= shown ? 'star-full' : 'star-empty'} />
            </svg>
          </button>
        ))}
      </div>
      <span className="star-word">{RATING_WORDS[shown] || 'Toque nas estrelas'}</span>
    </div>
  );
}
