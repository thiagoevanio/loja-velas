// Gera as imagens das velas (ilustrações em estilo "foto de produto") em public/velas/.
// Uso: node ferramentas/gerar-fotos-velas.mjs
// Cada vela ganha 2 imagens: a vela acesa com ingredientes do perfume, e a vela com a caixa.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const OUT = resolve('public/velas');
const WORK = join(tmpdir(), 'velas-render');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1200;
const H = 1500;
mkdirSync(OUT, { recursive: true });
mkdirSync(WORK, { recursive: true });

export const VELAS = [
  { id: 'ambar', name: 'Âmbar & Baunilha', bg: '#F5D7A1', table: '#E9C27F', glass: '#B8691F', glassOp: 0.78, wax: '#F8E9CC', box: '#F2B544', props: 'baunilha' },
  { id: 'figo', name: 'Figo & Cedro', bg: '#DCE5CC', table: '#C6D3AF', glass: '#2E3B2B', glassOp: 0.9, wax: '#EFE8DA', box: '#8FB07A', props: 'figo' },
  { id: 'laranjeira', name: 'Flor de Laranjeira', bg: '#FBDCCB', table: '#F4C3A9', glass: '#FFFFFF', glassOp: 0.55, wax: '#FFF4E6', box: '#F7B79A', props: 'laranjeira' },
  { id: 'tabaco', name: 'Madeira & Tabaco', bg: '#E8CDB8', table: '#D4AE92', glass: '#1D1917', glassOp: 0.95, wax: '#EFE1CF', box: '#9A5B3C', props: 'madeira' },
  { id: 'lavanda', name: 'Lavanda Provençal', bg: '#E4DCF6', table: '#CFC2EE', glass: '#6B57A8', glassOp: 0.75, wax: '#F4EFFA', box: '#B9A7EA', props: 'lavanda' },
  { id: 'cha', name: 'Chá Branco', bg: '#E1EEE8', table: '#C7DED4', glass: '#E9F2EE', glassOp: 0.55, wax: '#FBF8F1', box: '#9FC7B6', props: 'cha' },
];

/* ---------------- peças reutilizáveis ---------------- */
const defs = (v) => `
<defs>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#FFE7B0" stop-opacity="0.95"/>
    <stop offset="0.45" stop-color="#FFD27A" stop-opacity="0.35"/>
    <stop offset="1" stop-color="#FFD27A" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="flame" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="#FF6A13"/><stop offset="0.55" stop-color="#FFB23F"/><stop offset="1" stop-color="#FFF3C4"/>
  </linearGradient>
  <linearGradient id="glassShade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity="0.18"/><stop offset="0.25" stop-color="#000" stop-opacity="0"/>
    <stop offset="0.7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/>
  </linearGradient>
  <linearGradient id="light" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="softer" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>`;

const scene = (v) => `
  <rect width="${W}" height="${H}" fill="${v.bg}"/>
  <rect y="1060" width="${W}" height="${H - 1060}" fill="${v.table}"/>
  <rect y="1060" width="${W}" height="6" fill="#000" opacity="0.05"/>
  <rect width="${W}" height="1060" fill="url(#light)" opacity="0.6"/>`;

/** Pote de vela. (cx = centro, top = topo do vidro, w/h = tamanho) */
function jar(v, { cx, top, w, h, lit = true, name = true, lid = false }) {
  const x = cx - w / 2;
  const r = w * 0.09;
  const waxY = top + h * 0.12;
  const lw = w * 0.66;
  const lh = h * 0.36;
  const ly = top + h * 0.38;
  return `
  <ellipse cx="${cx}" cy="${top + h + 6}" rx="${w * 0.62}" ry="${w * 0.07}" fill="#000" opacity="0.22" filter="url(#softer)"/>
  ${lit ? `<circle cx="${cx}" cy="${top - h * 0.08}" r="${w * 0.75}" fill="url(#glow)"/>` : ''}
  <rect x="${x}" y="${top}" width="${w}" height="${h}" rx="${r}" fill="${v.glass}" fill-opacity="${v.glassOp}"/>
  <rect x="${x + w * 0.06}" y="${waxY}" width="${w * 0.88}" height="${h * 0.8}" rx="${r * 0.7}" fill="${v.wax}" opacity="${v.glassOp > 0.85 ? 0.12 : 0.55}"/>
  <ellipse cx="${cx}" cy="${waxY}" rx="${w * 0.44}" ry="${w * 0.055}" fill="${v.wax}"/>
  <ellipse cx="${cx}" cy="${waxY}" rx="${w * 0.44}" ry="${w * 0.055}" fill="#000" opacity="0.05"/>
  <rect x="${x}" y="${top}" width="${w}" height="${h}" rx="${r}" fill="url(#glassShade)"/>
  <rect x="${x + w * 0.07}" y="${top + h * 0.06}" width="${w * 0.05}" height="${h * 0.82}" rx="${w * 0.025}" fill="#fff" opacity="0.32"/>
  <rect x="${x + w * 0.86}" y="${top + h * 0.1}" width="${w * 0.02}" height="${h * 0.7}" rx="${w * 0.01}" fill="#fff" opacity="0.22"/>
  <rect x="${x + w * 0.03}" y="${top + h * 0.93}" width="${w * 0.94}" height="${h * 0.05}" rx="${w * 0.02}" fill="#fff" opacity="0.14"/>
  <rect x="${cx - lw / 2}" y="${ly}" width="${lw}" height="${lh}" rx="${w * 0.04}" fill="#FFFFFF"/>
  <text x="${cx}" y="${ly + lh * 0.42}" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="${w * 0.092}" letter-spacing="${-w * 0.004}" fill="#111">aroma suave</text>
  ${name ? `<text x="${cx}" y="${ly + lh * 0.66}" text-anchor="middle" font-family="Instrument Sans" font-weight="600" font-size="${w * 0.052}" fill="#111">${v.name.replace('&', '&amp;')}</text>` : ''}
  <text x="${cx}" y="${ly + lh * 0.85}" text-anchor="middle" font-family="Instrument Sans" font-weight="500" font-size="${w * 0.038}" fill="#6a6a66">220 g · cera vegetal</text>
  ${lit ? `
  <rect x="${cx - 3.5}" y="${waxY - h * 0.1}" width="7" height="${h * 0.1}" rx="3.5" fill="#1a1613"/>
  <g transform="translate(${cx} ${waxY - h * 0.1})">
    <path d="M0 -${h * 0.19} C ${w * 0.075} -${h * 0.1} ${w * 0.08} -${h * 0.04} ${w * 0.035} 0 C ${w * 0.015} ${h * 0.012} -${w * 0.015} ${h * 0.012} -${w * 0.035} 0 C -${w * 0.08} -${h * 0.04} -${w * 0.075} -${h * 0.1} 0 -${h * 0.19} Z" fill="url(#flame)"/>
    <path d="M0 -${h * 0.085} C ${w * 0.03} -${h * 0.045} ${w * 0.028} -${h * 0.015} ${w * 0.01} -${h * 0.002} C 0 ${h * 0.004} 0 ${h * 0.004} -${w * 0.01} -${h * 0.002} C -${w * 0.028} -${h * 0.015} -${w * 0.03} -${h * 0.045} 0 -${h * 0.085} Z" fill="#fff" opacity="0.75"/>
  </g>` : `<rect x="${cx - 3.5}" y="${waxY - h * 0.05}" width="7" height="${h * 0.05}" rx="3.5" fill="#1a1613"/>`}
  ${lid ? '' : ''}`;
}

/* ---------------- ingredientes de cada perfume ---------------- */
const leaf = (x, y, s, rot, color = '#5E8B4E') => `
  <g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <path d="M0 0 C 40 -60 120 -70 170 -10 C 110 30 40 40 0 0 Z" fill="${color}"/>
    <path d="M0 0 C 60 -18 110 -18 168 -10" stroke="#fff" stroke-opacity="0.35" stroke-width="3" fill="none"/>
  </g>`;

const flower = (x, y, s, petal = '#FFFFFF', center = '#F5C243') => `
  <g transform="translate(${x} ${y}) scale(${s})">
    ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-26" rx="17" ry="28" fill="${petal}" transform="rotate(${a})"/>`).join('')}
    ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-26" rx="17" ry="28" fill="#000" opacity="0.04" transform="rotate(${a + 8})"/>`).join('')}
    <circle r="12" fill="${center}"/>
  </g>`;

const shadow = (x, y, rx, ry = 14) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity="0.16" filter="url(#softer)"/>`;

const PROPS = {
  baunilha: () => `
    ${shadow(250, 1235, 190)}
    <g transform="rotate(-8 250 1200)">
      <rect x="70" y="1180" width="360" height="26" rx="13" fill="#3B2416"/>
      <rect x="90" y="1214" width="330" height="22" rx="11" fill="#4A2D1B"/>
      <rect x="80" y="1186" width="330" height="6" rx="3" fill="#fff" opacity="0.12"/>
    </g>
    ${flower(300, 1300, 1.35, '#FFF8E6', '#EFC35A')}
    ${shadow(960, 1250, 120)}
    <g transform="translate(960 1210)">
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse cx="0" cy="-48" rx="20" ry="48" fill="#7A4524" transform="rotate(${a})"/>`).join('')}
      <circle r="20" fill="#5B3219"/>
    </g>
    ${leaf(1010, 1360, 0.9, -160, '#7E9C5C')}`,
  figo: () => `
    ${shadow(250, 1290, 150)}
    ${leaf(90, 1330, 1.7, -25, '#4F7A43')}
    <g transform="translate(250 1205)">
      <path d="M0 -120 C 30 -120 40 -90 50 -60 C 110 -20 120 70 60 100 C 20 118 -20 118 -60 100 C -120 70 -110 -20 -50 -60 C -40 -90 -30 -120 0 -120 Z" fill="#5B3A5E"/>
      <path d="M-10 -125 C -8 -140 8 -140 10 -125 Z" fill="#5E7A44"/>
      <path d="M-70 10 C -60 -40 -30 -60 -10 -70" stroke="#fff" stroke-opacity="0.18" stroke-width="10" fill="none" stroke-linecap="round"/>
    </g>
    ${shadow(960, 1290, 120)}
    <g transform="translate(960 1235)">
      <path d="M0 -95 C 85 -95 115 -10 100 30 C 80 80 -80 80 -100 30 C -115 -10 -85 -95 0 -95 Z" fill="#6A4269"/>
      <path d="M0 -80 C 70 -80 92 -10 80 22 C 62 60 -62 60 -80 22 C -92 -10 -70 -80 0 -80 Z" fill="#F2B3A0"/>
      <path d="M0 -55 C 40 -50 52 -5 42 15 C 28 38 -28 38 -42 15 C -52 -5 -40 -50 0 -55 Z" fill="#D9586A"/>
      ${Array.from({ length: 14 }, (_, i) => `<circle cx="${Math.cos(i * 1.7) * (14 + (i % 4) * 7)}" cy="${-10 + Math.sin(i * 1.7) * (14 + (i % 4) * 6)}" r="3.5" fill="#FBE3B8"/>`).join('')}
    </g>`,
  laranjeira: () => `
    ${shadow(240, 1300, 140)}
    <g transform="translate(240 1220)">
      <circle r="98" fill="#F28C28"/>
      <circle r="98" fill="url(#light)" opacity="0.5"/>
      <circle cx="-30" cy="-34" r="14" fill="#fff" opacity="0.25"/>
      <path d="M-8 -96 C 0 -112 20 -116 34 -110" stroke="#5E8B4E" stroke-width="7" fill="none" stroke-linecap="round"/>
    </g>
    ${leaf(260, 1135, 0.8, -40)}
    ${flower(140, 1360, 1.1)}
    ${flower(940, 1300, 1.4)}
    ${flower(1060, 1220, 1.0)}
    ${leaf(860, 1380, 0.9, -170)}`,
  madeira: () => `
    ${shadow(250, 1290, 170)}
    <g transform="translate(250 1225)">
      <ellipse rx="150" ry="58" cy="40" fill="#6B4027"/>
      <ellipse rx="150" ry="58" fill="#D7A877"/>
      ${[120, 90, 60, 32].map((r) => `<ellipse rx="${r}" ry="${r * 0.39}" fill="none" stroke="#B07D4D" stroke-width="5"/>`).join('')}
      <circle r="8" fill="#8A5A32"/>
    </g>
    ${shadow(960, 1280, 150)}
    <g transform="translate(960 1235) rotate(-18)">
      <path d="M-150 0 C -90 -70 70 -80 160 -10 C 70 50 -90 50 -150 0 Z" fill="#7A4A26"/>
      <path d="M-140 0 C -40 -14 70 -14 156 -10" stroke="#E2B07A" stroke-opacity="0.6" stroke-width="5" fill="none"/>
      ${[-80, -30, 20, 70].map((x) => `<path d="M${x} -8 L ${x + 30} -40" stroke="#E2B07A" stroke-opacity="0.45" stroke-width="3"/>`).join('')}
    </g>`,
  lavanda: () => {
    const sprig = (x, y, rot, s) => `
      <g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
        <path d="M0 0 L 0 -380" stroke="#6F8F55" stroke-width="7" stroke-linecap="round"/>
        ${Array.from({ length: 11 }, (_, i) => `
          <ellipse cx="-11" cy="${-230 - i * 15}" rx="10" ry="16" fill="${i % 2 ? '#7C5FC4' : '#8E73D6'}" transform="rotate(-25 -11 ${-230 - i * 15})"/>
          <ellipse cx="11" cy="${-236 - i * 15}" rx="10" ry="16" fill="${i % 2 ? '#8E73D6' : '#7C5FC4'}" transform="rotate(25 11 ${-236 - i * 15})"/>`).join('')}
      </g>`;
    return `${shadow(230, 1300, 170)}${sprig(150, 1320, 62, 0.95)}${sprig(170, 1360, 70, 0.9)}${sprig(200, 1290, 55, 0.8)}
      ${shadow(980, 1300, 150)}${sprig(1080, 1330, -64, 0.95)}${sprig(1060, 1370, -72, 0.85)}`;
  },
  cha: () => `
    ${shadow(240, 1285, 150)}
    <g transform="translate(240 1210)">
      <path d="M-115 -40 L 115 -40 C 112 50 70 95 0 95 C -70 95 -112 50 -115 -40 Z" fill="#FFFFFF"/>
      <ellipse cy="-40" rx="115" ry="26" fill="#F4F1EA"/>
      <ellipse cy="-38" rx="98" ry="19" fill="#D8C27A"/>
      <path d="M112 -10 C 160 -10 160 50 100 50" stroke="#FFFFFF" stroke-width="18" fill="none"/>
      <ellipse cy="98" rx="150" ry="18" fill="#FFFFFF"/>
    </g>
    ${leaf(870, 1300, 0.75, -20, '#6E9B5A')}
    ${leaf(930, 1250, 0.7, 15, '#86AE6E')}
    ${leaf(1000, 1330, 0.65, -60, '#5E8B4E')}
    ${leaf(940, 1380, 0.6, 160, '#7FA866')}`,
};

/* ---------------- caixa (embalagem) ---------------- */
function box(v, { x, y, w, h }) {
  const d = w * 0.22;
  return `
  <ellipse cx="${x + w / 2 + d / 2}" cy="${y + h + 4}" rx="${w * 0.66}" ry="${w * 0.07}" fill="#000" opacity="0.2" filter="url(#softer)"/>
  <path d="M${x} ${y} L ${x + d} ${y - d * 0.6} L ${x + w + d} ${y - d * 0.6} L ${x + w} ${y} Z" fill="${v.box}"/>
  <path d="M${x} ${y} L ${x + d} ${y - d * 0.6} L ${x + w + d} ${y - d * 0.6} L ${x + w} ${y} Z" fill="#fff" opacity="0.25"/>
  <path d="M${x + w} ${y} L ${x + w + d} ${y - d * 0.6} L ${x + w + d} ${y + h - d * 0.6} L ${x + w} ${y + h} Z" fill="${v.box}"/>
  <path d="M${x + w} ${y} L ${x + w + d} ${y - d * 0.6} L ${x + w + d} ${y + h - d * 0.6} L ${x + w} ${y + h} Z" fill="#000" opacity="0.18"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${v.box}"/>
  <text x="${x + w / 2}" y="${y + h * 0.42}" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="${w * 0.13}" letter-spacing="${-w * 0.005}" fill="#111">aroma suave</text>
  <text x="${x + w / 2}" y="${y + h * 0.52}" text-anchor="middle" font-family="Instrument Sans" font-weight="600" font-size="${w * 0.055}" fill="#111">${v.name.replace('&', '&amp;')}</text>
  <rect x="${x + w * 0.3}" y="${y + h * 0.6}" width="${w * 0.4}" height="3" fill="#111" opacity="0.6"/>
  <text x="${x + w / 2}" y="${y + h * 0.7}" text-anchor="middle" font-family="Instrument Sans" font-weight="500" font-size="${w * 0.04}" fill="#111" opacity="0.75">vela artesanal · 220 g</text>`;
}

/* ---------------- montagem ---------------- */
const page = (svg) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Instrument+Sans:wght@500;600&display=block" rel="stylesheet">
<style>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}</style></head><body>${svg}</body></html>`;

const foto1 = (v) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(v)}${scene(v)}
  ${PROPS[v.props]()}
  ${jar(v, { cx: 600, top: 470, w: 480, h: 640 })}</svg>`;

const foto2 = (v) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(v)}
  <rect width="${W}" height="${H}" fill="${v.table}"/>
  <rect width="${W}" height="1000" fill="${v.bg}"/>
  <rect width="${W}" height="1000" fill="url(#light)" opacity="0.6"/>
  ${box(v, { x: 170, y: 560, w: 470, h: 560 })}
  ${jar(v, { cx: 860, top: 760, w: 300, h: 400, lit: false, name: false })}</svg>`;

for (const v of VELAS) {
  for (const [n, svg] of [[1, foto1(v)], [2, foto2(v)]]) {
    const html = join(WORK, `${v.id}-${n}.html`);
    writeFileSync(html, page(svg));
    const png = join(OUT, `${v.id}-${n}.png`);
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(WORK, 'profile')}`,
      `--window-size=${W},${H}`, '--virtual-time-budget=8000', `--screenshot=${png}`, `file:///${html.replace(/\\/g, '/')}`,
    ], { stdio: 'ignore' });
    console.log('ok', `velas/${v.id}-${n}.png`);
  }
}
rmSync(WORK, { recursive: true, force: true });
