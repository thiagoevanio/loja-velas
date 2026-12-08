/**
 * Ilustração da vela — usada enquanto o produto não tem foto.
 * O fundo e o pote usam a cor da fragrância. `bare` remove o fundo.
 */
export default function CandleArt({ color = '#F2B544', label = '', lit = true, bare = false }) {
  const tint = `color-mix(in srgb, ${color} 34%, #ffffff)`;
  const shade = `color-mix(in srgb, ${color} 80%, #000000)`;
  return (
    <svg
      className="candle-art"
      viewBox="0 0 300 375"
      preserveAspectRatio={bare ? 'xMidYMid meet' : 'xMidYMid slice'}
      role="img"
      aria-label={label || 'Vela'}
    >
      {!bare && <rect width="300" height="375" style={{ fill: tint }} />}
      <ellipse cx="150" cy="324" rx="98" ry="9" fill="#000" opacity=".13" />
      {/* pote */}
      <rect x="66" y="152" width="168" height="172" rx="24" style={{ fill: color }} />
      <path d="M186 152h24a24 24 0 0 1 24 24v124a24 24 0 0 1-24 24h-24z" style={{ fill: shade }} opacity=".3" />
      {/* cera */}
      <ellipse cx="150" cy="163" rx="64" ry="7" fill="#fff" opacity=".6" />
      {/* rótulo */}
      <rect x="92" y="212" width="116" height="66" rx="12" fill="#fff" />
      <text x="150" y="247" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="21" letterSpacing="-1" fill="#111">
        aroma suave
      </text>
      <text x="150" y="263" textAnchor="middle" fontFamily="Instrument Sans, sans-serif" fontWeight="500" fontSize="8.5" fill="#6a6a66">
        vela artesanal
      </text>
      {/* pavio e chama */}
      <rect x="148.4" y="140" width="3.2" height="22" rx="1.6" fill="#111" />
      {lit && (
        <g className="candle-flame">
          <path d="M150 96c11 17 14 28 8 38-4 6-12 6-16 0-6-10-3-21 8-38z" fill="#FF7A1A" />
          <path d="M150 116c5 7 6 12 3 16-1.500 2-4.500 2-6 0-3-4-2-9 3-16z" fill="#FFD84D" />
        </g>
      )}
    </svg>
  );
}
