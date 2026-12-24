// Trendsetter pictures: every picture is drawn in code from a seed, so a pair id can always redraw it.
// draw(family, seed, opts) returns an SVG string, 200x200. opts.base keeps shared choices (brand name, layout) the
// same across the pictures in one pair; opts.name forces a brand name; opts.blur softens it (Sharp Eye).
import { mulberry32, hash2 } from './game.js';
import { SYLLABLES, WORDS } from './content.js';

const R = seed => mulberry32(hash2(seed, 0xa11ce));
const pickOf = (rng, a) => a[Math.floor(rng() * a.length)];
const between = (rng, lo, hi) => lo + rng() * (hi - lo);
const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360.0 | 0},${s | 0}%,${l | 0}%)`;
// Readable text on a fill: dark ink on light colours, white on dark ones.
const lightOf = c => { const m = /,(\d+)%\)$/.exec(c); return m ? +m[1] : 50; };
const inkOn = c => lightOf(c) > 62 ? '#1b1236' : '#ffffff';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const FONTS = [
  { f: '"Avenir Next", "Segoe UI", Helvetica, sans-serif', w: 0.58 },
  { f: 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', w: 0.6 },
  { f: 'Georgia, "Times New Roman", serif', w: 0.58 },
  { f: 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif', w: 0.58 },
  { f: '"American Typewriter", "Courier New", monospace', w: 0.62 },
  { f: 'Menlo, Consolas, "Courier New", monospace', w: 0.62 },
  { f: '"Marker Felt", "Comic Sans MS", "Chalkboard SE", cursive', w: 0.55 },
  { f: 'Copperplate, "Copperplate Gothic Light", Georgia, serif', w: 0.72 },
  { f: '"Gill Sans", "Gill Sans MT", Calibri, sans-serif', w: 0.55 },
  { f: '"Helvetica Neue", Helvetica, Arial, sans-serif', w: 0.58 },
];

// Glyphs in a 100x100 box, fill only.
function starPath(points = 5, inner = 0.42) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / points, r = i % 2 ? 46 * inner : 46;
    d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)} `;
  }
  return d + 'Z';
}
function polyPath(n, rot = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = rot - Math.PI / 2 + i * 2 * Math.PI / n;
    d += `${i ? 'L' : 'M'}${(50 + 46 * Math.cos(a)).toFixed(1)} ${(50 + 46 * Math.sin(a)).toFixed(1)} `;
  }
  return d + 'Z';
}
export const GLYPHS = {
  star: starPath(),
  burst: starPath(12, 0.75),
  bolt: 'M58 4 L18 56 H45 L36 96 L82 40 H55 Z',
  heart: 'M50 88 C20 66 5 49 5 31 C5 15 17 6 30 6 C40 6 47 12 50 19 C53 12 60 6 70 6 C83 6 95 15 95 31 C95 49 80 66 50 88 Z',
  leaf: 'M12 88 C12 40 44 10 92 8 C92 58 60 88 12 88 Z',
  drop: 'M50 4 C50 4 16 48 16 64 C16 84 32 96 50 96 C68 96 84 84 84 64 C84 48 50 4 50 4 Z',
  play: 'M26 10 L86 50 L26 90 Z',
  moon: 'M62 6 A44 44 0 1 0 94 64 A34 34 0 1 1 62 6 Z',
  flame: 'M50 4 C60 24 82 36 82 62 C82 82 67 96 50 96 C33 96 18 82 18 62 C18 46 28 38 33 24 C40 38 45 41 48 41 C45 28 45 15 50 4 Z',
  chat: 'M10 20 Q10 10 20 10 H80 Q90 10 90 20 V60 Q90 70 80 70 H42 L22 90 V70 H20 Q10 70 10 60 Z',
  plus: 'M38 8 H62 V38 H92 V62 H62 V92 H38 V62 H8 V38 H38 Z',
  hex: polyPath(6, Math.PI / 6),
  diamond: 'M50 4 L94 50 L50 96 L6 50 Z',
  tri: polyPath(3),
  circle: 'M50 4 A46 46 0 1 1 49.9 4 Z',
  ring: 'M50 4 A46 46 0 1 1 49.9 4 Z M50 26 A24 24 0 1 0 50.1 26 Z',
  wave: 'M4 58 Q27 28 50 58 T96 58 V92 H4 Z',
  sun: starPath(16, 0.8),
  cloud: 'M25 78 A18 18 0 0 1 22 42 A24 24 0 0 1 66 32 A20 20 0 0 1 80 78 Z',
  mountain: 'M4 90 L36 30 L54 58 L66 42 L96 90 Z',
};
const GLYPH_NAMES = Object.keys(GLYPHS);
const glyph = (name, x, y, size, fill, extra = '') =>
  `<path d="${GLYPHS[name]}" fill="${fill}" fill-rule="evenodd" transform="translate(${x} ${y}) scale(${size / 100})" ${extra}/>`;

export function brandName(seed) {
  const rng = R(seed ^ 0x51ab);
  const n = rng() < 0.75 ? 2 : 3;
  let s = '';
  for (let i = 0; i < n; i++) s += pickOf(rng, SYLLABLES);
  s = s.slice(0, 9);
  return s[0].toUpperCase() + s.slice(1);
}

function scheme(rng) {
  const h = between(rng, 0, 360);
  const kind = pickOf(rng, ['analogous', 'complement', 'triad', 'mono', 'pastel', 'earthy', 'neon']);
  const sat = kind === 'pastel' ? 55 : kind === 'earthy' ? 35 : kind === 'neon' ? 95 : between(rng, 55, 85);
  const lights = kind === 'pastel' ? [85, 78, 72, 66, 90] : kind === 'mono' ? [20, 35, 50, 65, 82] : [25, 45, 55, 68, 88];
  const hues = {
    analogous: [h, h + 25, h + 50, h - 25, h + 10], complement: [h, h + 180, h + 10, h + 190, h],
    triad: [h, h + 120, h + 240, h + 60, h], mono: [h, h, h, h, h], pastel: [h, h + 60, h + 140, h + 220, h + 300],
    earthy: [h % 60 + 10, h % 60 + 40, 90, 30, 45], neon: [h, h + 90, h + 180, h + 270, h + 45],
  }[kind];
  return hues.map((hh, i) => hsl(hh, kind === 'mono' ? sat - i * 6 : sat, lights[i]));
}

function wrap(body, opts, seed, bg = '#fff') {
  const id = `b${seed >>> 0}`;
  const filt = opts.blur ? `<defs><filter id="${id}f" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${opts.blur}"/></filter></defs>` : '';
  const g = opts.blur ? `<g filter="url(#${id}f)">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img"><rect width="200" height="200" fill="${bg}"/>${filt}${g}</svg>`;
}
// Font size that fits `text` in maxW. Width per character is a guess, so allow a margin; capitals run wider.
function fitText(text, font, maxW, maxSize, spacing = 0) {
  const n = Math.max(1, text.length);
  const caps = text === text.toUpperCase() ? 1.18 : 1;
  const size = (maxW * 0.92 - n * spacing) / (n * font.w * caps);
  return Math.max(8, Math.min(maxSize, size));
}

// ---------- families ----------
function logo(seed, opts) {
  const rng = R(seed);
  const name = opts.name || brandName(opts.base ?? seed);
  const dark = rng() < 0.3;
  const h = between(rng, 0, 360);
  const main = hsl(h, between(rng, 55, 85), dark ? 62 : between(rng, 38, 52));
  const accent = hsl(h + between(rng, 140, 220), 75, dark ? 70 : 55);
  const bg = dark ? hsl(h + 200, 25, 12) : rng() < 0.6 ? '#ffffff' : hsl(h + 30, 40, 95);
  const ink = dark ? '#f5f5f5' : hsl(h, 30, 15);
  const font = pickOf(rng, FONTS);
  const weight = pickOf(rng, [400, 600, 800, 900]);
  const sp = pickOf(rng, [0, 0, 1, 3, 6]);
  const txt = pickOf(rng, ['as', 'upper', 'lower']) === 'upper' ? name.toUpperCase() : rng() < 0.3 ? name.toLowerCase() : name;
  const g = pickOf(rng, GLYPH_NAMES);
  const layout = pickOf(rng, ['stack', 'stack', 'inline', 'badge', 'word']);
  let body = '';
  const T = (x, y, size, anchor, fill) => `<text x="${x}" y="${y}" font-family='${font.f}' font-weight="${weight}" font-size="${size.toFixed(1)}" letter-spacing="${sp}" text-anchor="${anchor}" fill="${fill}" dominant-baseline="middle">${esc(txt)}</text>`;
  if (layout === 'stack') {
    body += glyph(g, 66, 30, 68, main);
    if (rng() < 0.4) body += glyph(pickOf(rng, ['circle', 'ring', 'diamond']), 116, 26, 18, accent);
    body += T(100, 140, fitText(txt, font, 176, 34, sp), 'middle', ink);
  } else if (layout === 'inline') {
    body += glyph(g, 10, 76, 48, main);
    body += T(66, 101, fitText(txt, font, 128, 30, sp), 'start', ink);
  } else if (layout === 'badge') {
    const shape = pickOf(rng, ['circle', 'hex', 'diamond', 'burst']);
    body += glyph(shape, 14, 14, 172, main);
    if (rng() < 0.5) body += glyph(shape, 24, 24, 152, 'none', `stroke="${dark ? bg : '#fff'}" stroke-width="${(3 / 1.52).toFixed(1)}"`);
    body += T(100, 102, fitText(txt, font, shape === 'diamond' ? 110 : 138, 30, sp), 'middle', '#fff');
  } else {
    body += T(100, 96, fitText(txt, font, 180, 40, sp), 'middle', ink);
    body += rng() < 0.5 ? `<rect x="40" y="124" width="120" height="6" rx="3" fill="${accent}"/>` : glyph(g, 160, 50, 22, accent);
  }
  return wrap(body, opts, seed, bg);
}

function palette(seed, opts) {
  const rng = R(seed);
  const cols = scheme(rng);
  const shared = R(opts.base ?? seed);
  const layout = pickOf(shared, ['bars', 'stripes', 'dots', 'blocks']);
  let body = '';
  if (layout === 'bars') cols.forEach((c, i) => { body += `<rect x="${16 + i * 34}" y="20" width="30" height="160" rx="10" fill="${c}"/>`; });
  else if (layout === 'stripes') cols.forEach((c, i) => { body += `<rect x="0" y="${i * 40}" width="200" height="41" fill="${c}"/>`; });
  else if (layout === 'dots') {
    const pos = [[60, 60], [140, 60], [100, 100], [60, 140], [140, 140]];
    cols.forEach((c, i) => { body += `<circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="${i === 2 ? 40 : 36}" fill="${c}"/>`; });
  } else {
    body += `<rect x="0" y="0" width="120" height="120" fill="${cols[0]}"/><rect x="120" y="0" width="80" height="70" fill="${cols[1]}"/>` +
      `<rect x="120" y="70" width="80" height="130" fill="${cols[2]}"/><rect x="0" y="120" width="60" height="80" fill="${cols[3]}"/>` +
      `<rect x="60" y="120" width="60" height="80" fill="${cols[4]}"/>`;
  }
  return wrap(body, opts, seed, '#fafafa');
}

function icon(seed, opts) {
  const rng = R(seed);
  const id = `i${seed >>> 0}`;
  const h = between(rng, 0, 360);
  const c1 = hsl(h, between(rng, 60, 90), between(rng, 45, 60)), c2 = hsl(h + between(rng, 20, 70), 85, between(rng, 35, 55));
  const flat = rng() < 0.3;
  const g = pickOf(rng, GLYPH_NAMES);
  const light = rng() < 0.25;
  const fg = light ? hsl(h, 70, 30) : '#fff';
  const bgTile = light ? hsl(h, 60, 94) : `url(#${id})`;
  const angle = pickOf(rng, [[0, 0, 1, 1], [0, 0, 0, 1], [1, 0, 0, 1]]);
  let body = `<defs><linearGradient id="${id}" x1="${angle[0]}" y1="${angle[1]}" x2="${angle[2]}" y2="${angle[3]}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${flat ? c1 : c2}"/></linearGradient></defs>`;
  body += `<rect x="18" y="18" width="164" height="164" rx="38" fill="${bgTile}"/>`;
  if (rng() < 0.35) body += glyph(pickOf(rng, ['circle', 'hex', 'diamond']), 46, 46, 108, light ? hsl(h, 60, 85) : 'rgba(255,255,255,0.18)');
  body += glyph(g, 60, 60, 80, fg);
  if (rng() < 0.25) body += `<circle cx="150" cy="50" r="13" fill="${hsl(h + 180, 85, 55)}" stroke="#fff" stroke-width="4"/>`;
  return wrap(body, opts, seed, '#f2f2f4');
}

function poster(seed, opts) {
  const rng = R(seed);
  const cols = scheme(rng);
  const bg = cols[pickOf(rng, [0, 4])];
  const word = pickOf(rng, WORDS);
  const font = pickOf(rng, FONTS);
  const comp = pickOf(rng, ['sun', 'stripes', 'circles', 'triangle', 'dots', 'split']);
  let body = '';
  if (comp === 'sun') {
    body += `<circle cx="100" cy="88" r="56" fill="${cols[2]}"/>`;
    for (let i = 0; i < 4; i++) body += `<rect x="0" y="${120 + i * 14}" width="200" height="7" fill="${cols[1]}" opacity="${1 - i * 0.18}"/>`;
  } else if (comp === 'stripes') {
    for (let i = -2; i < 8; i++) body += `<rect x="${i * 34}" y="-40" width="16" height="280" fill="${cols[i & 1 ? 1 : 2]}" transform="rotate(30 100 100)"/>`;
  } else if (comp === 'circles') {
    for (let i = 0; i < 5; i++) body += `<circle cx="${between(rng, 30, 170)}" cy="${between(rng, 30, 140)}" r="${between(rng, 18, 54)}" fill="${cols[i]}" opacity="0.85"/>`;
  } else if (comp === 'triangle') {
    body += `<path d="M100 18 L178 150 H22 Z" fill="${cols[1]}"/><path d="M100 60 L150 146 H50 Z" fill="${cols[2]}"/>`;
  } else if (comp === 'dots') {
    for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) body += `<circle cx="${20 + x * 32}" cy="${18 + y * 30}" r="${6 + ((x + y) % 3) * 3}" fill="${cols[(x + y) % 3 + 1]}"/>`;
  } else {
    body += `<rect x="0" y="0" width="100" height="160" fill="${cols[1]}"/><circle cx="100" cy="80" r="44" fill="${cols[2]}"/>`;
  }
  const size = fitText(word, font, 176, 44);
  const yTop = rng() < 0.5;
  body += `<rect x="0" y="${yTop ? 0 : 156}" width="200" height="44" fill="${cols[3]}"/>`;
  body += `<text x="100" y="${yTop ? 23 : 179}" font-family='${font.f}' font-weight="900" font-size="${Math.min(size, 34).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${inkOn(cols[3])}">${word}</text>`;
  return wrap(body, opts, seed, bg);
}

function pattern(seed, opts) {
  const rng = R(seed);
  const id = `p${seed >>> 0}`;
  const cols = scheme(rng);
  const kind = pickOf(rng, ['dots', 'stripes', 'checks', 'zigzag', 'tris', 'plus', 'waves', 'scales']);
  const s = pickOf(rng, [20, 25, 40]);
  const [bg, a, b] = [cols[4], cols[pickOf(rng, [0, 1])], cols[2]];
  let tile = '';
  if (kind === 'dots') tile = `<circle cx="${s / 2}" cy="${s / 2}" r="${s / 4}" fill="${a}"/>`;
  else if (kind === 'stripes') tile = `<rect width="${s / 2}" height="${s}" fill="${a}"/>`;
  else if (kind === 'checks') tile = `<rect width="${s / 2}" height="${s / 2}" fill="${a}"/><rect x="${s / 2}" y="${s / 2}" width="${s / 2}" height="${s / 2}" fill="${b}"/>`;
  else if (kind === 'zigzag') tile = `<path d="M0 ${s * 0.7} L${s / 2} ${s * 0.3} L${s} ${s * 0.7}" stroke="${a}" stroke-width="${s / 6}" fill="none"/>`;
  else if (kind === 'tris') tile = `<path d="M0 ${s} L${s / 2} 0 L${s} ${s} Z" fill="${a}"/>`;
  else if (kind === 'plus') tile = `<path d="M${s * 0.4} ${s * 0.15} h${s * 0.2} v${s * 0.25} h${s * 0.25} v${s * 0.2} h-${s * 0.25} v${s * 0.25} h-${s * 0.2} v-${s * 0.25} h-${s * 0.25} v-${s * 0.2} h${s * 0.25} Z" fill="${a}"/>`;
  else if (kind === 'waves') tile = `<path d="M0 ${s / 2} Q${s / 4} 0 ${s / 2} ${s / 2} T${s} ${s / 2}" stroke="${a}" stroke-width="${s / 7}" fill="none"/>`;
  else tile = `<circle cx="${s / 2}" cy="${s}" r="${s / 2}" fill="${a}" stroke="${b}" stroke-width="2"/><circle cx="0" cy="${s / 2}" r="${s / 2}" fill="${a}" stroke="${b}" stroke-width="2"/><circle cx="${s}" cy="${s / 2}" r="${s / 2}" fill="${a}" stroke="${b}" stroke-width="2"/>`;
  const rot = pickOf(rng, [0, 0, 45]);
  const body = `<defs><pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})">${tile}</pattern></defs><rect width="200" height="200" fill="url(#${id})"/>`;
  return wrap(body, opts, seed, bg);
}

function badge(seed, opts) {
  const rng = R(seed);
  const cols = scheme(rng);
  const shape = pickOf(rng, ['circle', 'burst', 'hex', 'sun', 'heart', 'cloud']);
  const g = pickOf(rng, GLYPH_NAMES.filter(n => n !== shape));
  const word = pickOf(rng, WORDS);
  const font = pickOf(rng, FONTS);
  let body = glyph(shape, 12, 12, 176, '#fff');
  body += glyph(shape, 20, 20, 160, cols[1]);
  const ink = inkOn(cols[1]);
  body += glyph(g, 70, 46, 60, ink);
  body += `<text x="100" y="140" font-family='${font.f}' font-weight="900" font-size="${fitText(word, font, 104, 26).toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="${ink}">${word}</text>`;
  return wrap(body, opts, seed, cols[3] === cols[1] ? '#eee' : hsl(between(rng, 0, 360), 25, 92));
}

const FAMILY_FN = { logo, palette, icon, poster, pattern, badge };
export function draw(family, seed, opts = {}) {
  const fn = FAMILY_FN[family];
  if (!fn) throw new Error(`unknown family ${family}`);
  return fn(seed | 0, opts);
}
// All pictures for a pair (taste or studio) or a blur Sharp Eye round.
export function drawPair(pair) {
  if (pair.kind === 'sharp' && pair.sub === 'blur') {
    const s = pair.seeds[0];
    return [0, 1].map(i => draw(pair.family, s, { blur: i === pair.answer ? 0 : pair.blur }));
  }
  return pair.seeds.map(s => draw(pair.family, s, { base: pair.seeds[0], name: pair.name }));
}
// Sharp Eye grid colours: one tile differs by `delta` in lightness.
export function gridColours(pair) {
  const n = pair.size * pair.size;
  const off = pair.light > 55 ? -pair.delta / 2 : pair.delta / 2;
  return Array.from({ length: n }, (_, i) => hsl(pair.hue, pair.sat, pair.light + (i === pair.answer ? off : 0)));
}
