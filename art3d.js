// Trendsetter 3D pictures: maps the emoji used in content.js and ui.js to the pictures in art3d/, which Blender
// renders (tools/make_art.sh). A picture that is missing or fails to load shows the emoji instead, so the game
// still runs without the art3d/ folder.
import { variants } from './game.js';

const bare = e => e.replace(/\uFE0F/g, '');   // the same emoji with or without its "show as picture" mark
const RAW = {
  '👏': 'fan', '🔁': 'reposter', '✍️': 'blog', '🎙️': 'podcast', '🪧': 'billboard', '📰': 'magazine', '📺': 'tv',
  '👗': 'fashion', '🛰️': 'satellite', '🔮': 'lab',
  '👁️': 'eye', '🦅': 'eagle', '💬': 'chat', '#️⃣': 'hashtag', '📈': 'chart', '🗞️': 'news', '🌐': 'web', '🔥': 'flame',
  '☄️': 'comet', '🍀': 'clover', '✨': 'sparkles', '🔍': 'magnifier', '🔬': 'microscope', '🌙': 'moon', '🌍': 'earth',
  '🏆': 'trophy', '🔒': 'lock', '❓': 'soon', '⭐': 'hype', '👑': 'crown',
};
const NAMES = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [bare(k), v]));
export const SPARKS = [['spark', '✨'], ['hype', '⭐'], ['heart', '💖'], ['gem', '💎']];   // [picture, emoji if it is missing]

export const picName = emoji => NAMES[bare(emoji)] || null;
export const picUrl = name => `art3d/pic-${name}.webp`;
export const sparkUrl = name => name === 'hype' ? picUrl('hype') : `art3d/spark-${name}.webp`;
const img = (url, emoji, cls) =>
  `<img class="${cls}" src="${url}" alt="${emoji}" draggable="false" decoding="sync" onerror="this.replaceWith(this.alt)">`;

// HTML for an emoji: its 3D picture when there is one, otherwise the emoji itself.
export function pic(emoji, cls = '') {
  const name = picName(emoji);
  return name ? img(picUrl(name), emoji, `p3 ${cls}`.trim()) : emoji;
}
export const sparkPic = i => { const [name, emoji] = SPARKS[i % SPARKS.length]; return img(sparkUrl(name), emoji, 's3'); };

// ---------- pictures players choose between ----------
export const pickUrl = (family, n) => `art3d/pick-${family}-${String(n).padStart(2, '0')}.webp`;
export const pairUrls = pair => variants(pair).map(n => pickUrl(pair.family, n));
export const pickImg = url => `<img src="${url}" alt="" draggable="false" decoding="sync">`;
// Pictures are fetched a few rounds ahead. A rendered pair is shown only when all its pictures are here; otherwise the
// round uses a drawn pair, so nothing pops in late and a missing file never stops play.
const shots = new Map();   // url -> { im, state: 'wait' | 'ready' | 'failed', at }
const RETRY_MS = 60e3;     // a failed picture (a dropped connection, say) may be asked for again after this
function fetchShot(url) {
  const old = shots.get(url);
  if (old && !(old.state === 'failed' && Date.now() - old.at > RETRY_MS)) return old.done;
  const shot = { im: new Image(), state: 'wait', at: 0 };
  shot.done = new Promise(end => {
    const settle = state => { shot.state = state; shot.at = Date.now(); end(); };
    const ready = () => settle('ready');
    shot.im.onload = () => (shot.im.decode ? shot.im.decode().then(ready, ready) : ready());
    shot.im.onerror = () => settle('failed');
  });
  shots.set(url, shot);
  shot.im.src = url;
  return shot.done;
}
export function fetchPairs(pairs) {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(pairs.flatMap(pairUrls).map(fetchShot));
}
export const pairReady = pair => pairUrls(pair).every(u => shots.has(u) && shots.get(u).state === 'ready');
export function pictureFailed(url) { const s = shots.get(url); if (s) { s.state = 'failed'; s.at = Date.now(); } }
export const forgetPictures = () => shots.clear();   // for the tests

// Fetch every shop picture once at the start, so shop rows never pop in late.
const kept = [];
export function preload() {
  if (typeof Image === 'undefined') return;
  const urls = [...new Set(Object.values(NAMES))].map(picUrl).concat(SPARKS.map(s => sparkUrl(s[0])));
  for (const u of new Set(urls)) { const im = new Image(); im.src = u; kept.push(im); }
}
