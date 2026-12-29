// Trendsetter rules. Pure functions over a plain save object `st`; no DOM, so jsc can test it.
import { BUILDINGS, COST_GROWTH, RANKS, UPGRADES, ACHIEVEMENTS, RULES as R, FAMILIES, RENDERED, RENDERED_SCHEMES, STUDIO_PAIRS, SEASONS } from './content.js';

export const SAVE_VERSION = 1;

// ---------- random ----------
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(a, b) {
  let h = (a ^ 0x5bd1e995) | 0;
  h = Math.imul(h ^ (b + 0x9e3779b9 + (h << 6) + (h >>> 2)), 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

// ---------- state ----------
export function newState(now, seed = (now % 2147483647) | 0) {
  return {
    v: SAVE_VERSION, seed, created: now, last: now,
    hype: 0, earnedRun: 0, earnedAll: 0,
    owned: BUILDINGS.map(() => 0), upgrades: {}, ach: {},
    picks: 0, streak: 0, lastPick: 0, bestStreak: 0,
    sharpRight: 0, sharpWrong: 0, xp: 0, virals: 0, picksSinceViral: 0,
    nextSharp: 7, pairN: 0, studioDone: {},
    frenzyUntil: 0, stormUntil: 0,
    rebrands: 0, legacy: 0,
    side: { side: -1, run: 0 }, log: [],
    opts: { muted: false, qty: 1, seenIntro: false },
  };
}

// ---------- seasons ----------
// The season on the device's own calendar, or null. It is worked out from the date each time and never saved, so a clock
// set forward or back only changes the dressing. A clock that was never set (1970) has no season.
const NO_CLOCK = Date.UTC(2020, 0, 1);
export function seasonAt(now, rows = SEASONS) {
  if (!(now >= NO_CLOCK)) return null;
  const d = new Date(now), day = (d.getMonth() + 1) * 100 + d.getDate();
  return rows.find(({ from, to }) => {
    const a = from[0] * 100 + from[1], b = to[0] * 100 + to[1];
    return a <= b ? day >= a && day <= b : day >= a || day <= b;   // the second kind runs over New Year
  }) || null;
}
export const seasonPick = now => { const s = seasonAt(now); return s ? s.pick : 1; };

// ---------- modifiers ----------
export function mods(st) {
  const m = { bmult: BUILDINGS.map(() => 1), pickx: 1, pickpct: 0, cap: R.baseCap, viralUp: false, viralDur: 1,
    sharpX: 1, awayRate: R.awayRate, awayHours: R.awayHours };
  for (const u of UPGRADES) {
    if (!st.upgrades[u.id]) continue;
    const e = u.effect;
    if (e.kind === 'bmult') m.bmult[e.b] *= 2;
    else if (e.kind === 'pickx') m.pickx *= e.x;
    else if (e.kind === 'pickpct') m.pickpct += e.p;
    else if (e.kind === 'cap') m.cap = Math.max(m.cap, e.cap);
    else if (e.kind === 'viral') m.viralUp = true;
    else if (e.kind === 'viraldur') m.viralDur = 2;
    else if (e.kind === 'sharp') m.sharpX *= e.x;
    else if (e.kind === 'awayrate') m.awayRate = Math.max(m.awayRate, e.rate);
    else if (e.kind === 'awayhours') m.awayHours = Math.max(m.awayHours, e.hours);
  }
  return m;
}
export function rankOf(xp) { let r = 0; RANKS.forEach((k, i) => { if (xp >= k.xp) r = i; }); return r; }
export const rank = st => rankOf(st.xp);
export const achCount = st => Object.keys(st.ach).length;
export function globalMult(st) {
  return (1 + R.rankBonus * rank(st)) * (1 + R.achBonus * achCount(st)) * (1 + R.legacyBonus * st.legacy);
}
export function buildingHps(st, i, m = mods(st)) { return BUILDINGS[i].hps * m.bmult[i] * globalMult(st); }
export function baseHps(st, m = mods(st)) {
  const g = globalMult(st);
  let s = 0;
  BUILDINGS.forEach((b, i) => { s += st.owned[i] * b.hps * m.bmult[i]; });
  return s * g;
}
export const onRoll = (st, now) => st.streak >= R.rollAt && now - st.lastPick <= R.streakWindowMs;
export const frenzy = (st, now) => now < st.frenzyUntil;
export const storm = (st, now) => now < st.stormUntil;
export function hpsAt(st, now, m = mods(st)) {
  return baseHps(st, m) * (onRoll(st, now) ? R.rollMult : 1) * (frenzy(st, now) ? R.frenzyMult : 1);
}
export function liveStreak(st, now) { return now - st.lastPick <= R.streakWindowMs ? st.streak : 0; }
export function streakMult(st, now, m = mods(st)) { return 1 + R.streakStep * Math.min(liveStreak(st, now), m.cap); }
export function pickValue(st, now, m = mods(st)) {
  return (m.pickx * globalMult(st) + m.pickpct * hpsAt(st, now, m)) * streakMult(st, now, m) * (storm(st, now) ? R.stormMult : 1) * seasonPick(now);
}

// ---------- time ----------
function gain(st, x) { st.hype += x; st.earnedRun += x; st.earnedAll += x; }
// Production from st.last to now, split where Frenzy or "on a roll" ends so the rate is right in each piece.
export function tick(st, now) {
  if (now < st.last) {   // clock moved back: carry on from here instead of freezing until it catches up
    const back = st.last - now;
    for (const k of ['frenzyUntil', 'stormUntil']) if (st[k] > st.last) st[k] -= back;   // and keep only the time an effect had left
    if (st.lastPick > now) st.lastPick = Math.max(0, st.lastPick - back);
    st.last = now;
  }
  if (now <= st.last) return 0;
  const m = mods(st);
  const cuts = [st.frenzyUntil, st.lastPick + R.streakWindowMs].filter(t => t > st.last && t < now).sort((a, b) => a - b);
  let t0 = st.last, total = 0;
  for (const t1 of [...cuts, now]) {
    const mid = (t0 + t1) / 2;
    total += hpsAt(st, mid, m) * (t1 - t0) / 1000;
    t0 = t1;
  }
  gain(st, total);
  st.last = now;
  return total;
}
// Time away (page closed): buildings at the away rate, no boosts, capped in hours.
export function applyAway(st, now) {
  const m = mods(st);
  const away = Math.max(0, (now - st.last) / 1000);
  const secs = Math.min(away, m.awayHours * 3600);
  const got = baseHps(st, m) * secs * m.awayRate;
  gain(st, got);
  st.last = now;
  if (st.frenzyUntil < now) st.frenzyUntil = 0;
  if (st.stormUntil < now) st.stormUntil = 0;
  return { secs: away, got, capped: away > secs, rate: m.awayRate, hours: m.awayHours };
}

// ---------- pairs ----------
// The round on screen is a pure function of the save, so a reload shows the same pictures.
export function nextPair(st) {
  const n = st.pairN;
  const rng = mulberry32(hash2(st.seed, n));
  const r = rank(st);
  if (st.picks + 1 >= st.nextSharp) {
    if (rng() < 0.7) {
      const size = r < 2 ? 2 : r < 5 ? 3 : 4;
      const delta = Math.max(8, 30 - r * 3);
      return { kind: 'sharp', sub: 'grid', id: `sharp-grid-${n}`, size, hue: randInt(rng, 0, 359), sat: randInt(rng, 45, 80),
        light: randInt(rng, 40, 62), delta, answer: randInt(rng, 0, size * size - 1), q: 'Sharp Eye: tap the odd one out!' };
    }
    const blur = Math.max(0.9, 3.2 - r * 0.3);
    return { kind: 'sharp', sub: 'blur', id: `sharp-blur-${n}`, family: 'poster', seeds: [randInt(rng, 1, 1e9)], blur,
      answer: rng() < 0.5 ? 0 : 1, q: 'Sharp Eye: which one is sharper?' };
  }
  const viralRoll = rng();
  const m = mods(st);
  const viral = st.picksSinceViral >= (m.viralUp ? R.viralMinPicksUp : R.viralMinPicks) && viralRoll < (m.viralUp ? R.viralChanceUp : R.viralChance);
  const open = STUDIO_PAIRS.filter(p => !st.studioDone[p.id]);
  if (open.length && rng() < 1 / R.studioEvery) {
    const p = open[randInt(rng, 0, open.length - 1)];
    return { kind: 'studio', id: p.id, family: p.family, seeds: p.seeds, name: p.name, q: p.q, viral };
  }
  const fam = FAMILIES[randInt(rng, 0, FAMILIES.length - 1)];
  const count = rng() < R.quadChance ? 4 : 2;
  return tastePair(fam.id, randInt(rng, 1, 1e9), count, viral);
}
function tastePair(family, base, count, viral = false) {
  const seeds = Array.from({ length: count }, (_, i) => base + i * 7919);
  const q = count === 4 ? 'Pick your favourite' : FAMILIES.find(f => f.id === family).q;
  return { kind: 'taste', id: `${family}:${base}:${count}`, family, seeds, q, viral };
}
// The same pair again from the id in a save or a CSV row (taste pairs only).
export function pairFromId(id) {
  const [family, base, count] = String(id).split(':');
  return FAMILIES.some(f => f.id === family) && +base > 0 && +count > 0 ? tastePair(family, +base, +count) : null;
}

// ---------- Blender picture families ----------
export const isRendered = pair => pair.kind === 'taste' && RENDERED[pair.family] > 0;
// Which numbered pictures a rendered pair shows: all different, and always the same for the same pair.
export const schemeOf = n => (n + Math.floor(n / RENDERED_SCHEMES)) % RENDERED_SCHEMES;   // the colours of picture n, as mix() in picks.py
export function variants(pair) {
  const rng = mulberry32(hash2(pair.seeds[0], 0x3d3d));
  const left = Array.from({ length: RENDERED[pair.family] }, (_, i) => i);
  const used = new Set();
  return pair.seeds.map(() => {
    for (;;) {
      const n = left.splice(Math.floor(rng() * left.length), 1)[0];
      if (pair.seeds.length > 2 && used.has(schemeOf(n))) continue;   // four pictures: four colour schemes, so draw again
      used.add(schemeOf(n));
      return n;
    }
  });
}
// The drawn pair shown when a rendered one is not ready. It carries its own id, so the pick log says what was really on screen.
export function drawnInstead(pair) {
  const drawn = FAMILIES.filter(f => !RENDERED[f.id]);
  return tastePair(drawn[pair.seeds[0] % drawn.length].id, pair.seeds[0], pair.seeds.length, pair.viral);
}
// Rendered pairs that could come up in the next `n` rounds, so their pictures can be fetched early. Changes nothing.
export function comingUp(st, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const p = nextPair({ ...st, pairN: st.pairN + k, picks: st.picks + k, picksSinceViral: st.picksSinceViral + k, nextSharp: Infinity });
    if (isRendered(p)) out.push(p);
  }
  return out;
}

// ---------- picking ----------
const EFFECTS = [['frenzy', 45], ['windfall', 35], ['storm', 20]];
export function pick(st, pair, choice, now, ms = 1000) {
  tick(st, now);
  const m = mods(st);
  const rng = mulberry32(hash2(st.seed ^ 0x2545f491, st.pairN));
  const rankBefore = rank(st);
  if (now - st.lastPick > R.streakWindowMs) st.streak = 0;

  let flag = 0;
  if (ms < R.spamMs) flag = 1;
  if (pair.kind !== 'sharp' && pair.seeds.length === 2) {
    if (choice === st.side.side) st.side.run++; else st.side = { side: choice, run: 1 };
    if (!flag && st.side.run >= R.sameSideRun) flag = 2;
  }

  const out = { gain: 0, correct: null, effect: null, flag, rankUp: false, newAch: [] };
  if (pair.kind === 'sharp') {
    out.correct = choice === pair.answer;
    if (out.correct) {
      st.streak++;   // flags only keep a pick out of the data; they never cost the player
      out.gain = pickValue(st, now, m) * R.sharpPicks * m.sharpX;
      st.sharpRight++;
      st.xp += pair.sub === 'grid' && pair.size >= 4 ? 2 : 1;
    } else {
      st.streak = 0;
      st.sharpWrong++;
    }
    st.nextSharp = st.picks + 1 + randInt(rng, R.sharpEvery[0], R.sharpEvery[1]);
  } else {
    st.streak++;   // flags only keep a pick out of the data; they never cost the player
    out.gain = pickValue(st, now, m);
    if (pair.kind === 'studio') st.studioDone[pair.id] = true;
    if (pair.viral) {
      const roll = rng() * 100;
      let acc = 0;
      out.effect = EFFECTS.find(([, w]) => (acc += w) > roll)[0];
      if (out.effect === 'frenzy') st.frenzyUntil = now + R.frenzyMs * m.viralDur;
      else if (out.effect === 'storm') st.stormUntil = now + R.stormMs * m.viralDur;
      else out.windfall = Math.min(st.hype * R.windfallBank, baseHps(st, m) * R.windfallSecs * m.viralDur) + 13 * m.pickx;
      st.virals++;
      st.picksSinceViral = 0;
    } else st.picksSinceViral++;
  }
  if (out.windfall) out.gain += out.windfall;
  gain(st, out.gain);
  st.lastPick = now;
  st.picks++;
  st.pairN++;
  st.bestStreak = Math.max(st.bestStreak, st.streak);
  out.streak = st.streak;
  out.rankUp = rank(st) > rankBefore;
  st.log.push([Math.round(now / 1000), pair.id, choice, Math.round(ms), rank(st), flag, out.correct === null ? '' : out.correct ? 1 : 0]);
  if (st.log.length > R.logMax) st.log.splice(0, st.log.length - R.logMax);
  out.newAch = checkAchievements(st);
  return out;
}

// ---------- shop ----------
export function buildingCost(st, i, n = 1) {
  const b = BUILDINGS[i];
  return b.cost * Math.pow(COST_GROWTH, st.owned[i]) * (Math.pow(COST_GROWTH, n) - 1) / (COST_GROWTH - 1);
}
export function maxAffordable(st, i) {
  const b = BUILDINGS[i], g = COST_GROWTH;
  const first = b.cost * Math.pow(g, st.owned[i]);
  let n = Math.max(0, Math.floor(Math.log(st.hype * (g - 1) / first + 1) / Math.log(g)));
  // the log can land one off when Hype is exactly the price; settle it against the real cost
  while (n > 0 && buildingCost(st, i, n) > st.hype) n--;
  while (buildingCost(st, i, n + 1) <= st.hype) n++;
  return n;
}
export function buyBuilding(st, i, n = 1) {
  const cost = buildingCost(st, i, n);
  if (n < 1 || st.hype < cost) return false;
  st.hype -= cost;
  st.owned[i] += n;
  return true;
}
// A building shows once you could nearly afford it, or once you own the one before it.
export function buildingVisible(st, i) {
  return i === 0 || st.owned[i] > 0 || st.owned[i - 1] > 0 || st.earnedRun >= BUILDINGS[i].cost * 0.5;
}
export function needMet(st, u, m) {
  const n = u.need;
  if (n.building !== undefined) return st.owned[n.building] >= n.owned;
  if (n.picks !== undefined) return st.picks >= n.picks;
  if (n.hps !== undefined) return baseHps(st, m) >= n.hps;
  if (n.best !== undefined) return st.bestStreak >= n.best;
  if (n.virals !== undefined) return st.virals >= n.virals;
  if (n.sharp !== undefined) return st.sharpRight >= n.sharp;
  return true;
}
export function shopUpgrades(st) {
  const m = mods(st);
  return UPGRADES.filter(u => !st.upgrades[u.id] && needMet(st, u, m)).sort((a, b) => a.cost - b.cost);
}
export function buyUpgrade(st, id) {
  const u = UPGRADES.find(x => x.id === id);
  if (!u || st.upgrades[id] || st.hype < u.cost || !needMet(st, u, mods(st))) return false;
  st.hype -= u.cost;
  st.upgrades[id] = true;
  return true;
}

// ---------- achievements ----------
export function stat(st, name) {
  if (name === 'owned') return st.owned.reduce((a, b) => a + b, 0);
  if (name === 'rank') return rank(st);
  if (name === 'hps') return baseHps(st);
  if (name === 'labs') return st.owned[BUILDINGS.length - 1];
  return st[name] || 0;
}
export function checkAchievements(st) {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (!st.ach[a.id] && stat(st, a.stat) >= a.at) { st.ach[a.id] = true; got.push(a); }
  }
  return got;
}

// ---------- rebrand ----------
export const legacyFor = earnedAll => Math.floor(Math.cbrt(earnedAll / R.rebrandAt));
export const rebrandGain = st => Math.max(0, legacyFor(st.earnedAll) - st.legacy);
export function rebrand(st, now) {
  const g = rebrandGain(st);
  if (g < 1) return false;
  tick(st, now);
  Object.assign(st, {
    legacy: st.legacy + g, rebrands: st.rebrands + 1,
    hype: 0, earnedRun: 0, owned: BUILDINGS.map(() => 0), upgrades: {},
    streak: 0, frenzyUntil: 0, stormUntil: 0, picksSinceViral: 0, last: now,
  });
  checkAchievements(st);
  return g;
}

// ---------- saves ----------
export function migrate(st, now) {
  const fresh = newState(now, st && Number.isFinite(st.seed) ? st.seed : undefined);
  if (!st || typeof st !== 'object') return fresh;
  const out = { ...fresh, ...st, opts: { ...fresh.opts, ...(st.opts || {}) }, side: st.side || fresh.side };
  if (!Array.isArray(out.owned) || out.owned.length !== BUILDINGS.length) out.owned = BUILDINGS.map((_, i) => (st.owned && st.owned[i]) || 0);
  out.owned = out.owned.map(n => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0));
  for (const k of Object.keys(fresh)) if (typeof fresh[k] === 'number' && !Number.isFinite(out[k])) out[k] = fresh[k];  // a null/NaN in the save never spreads
  if (!out.upgrades || typeof out.upgrades !== 'object') out.upgrades = {};
  if (!out.ach || typeof out.ach !== 'object') out.ach = {};
  if (!Array.isArray(out.log)) out.log = [];
  out.v = SAVE_VERSION;
  return out;
}

// ---------- pick export (CSV) ----------
export function picksCsv(st) {
  const rows = [['time_utc', 'pair', 'choice', 'ms', 'rank', 'flag', 'sharp_right']];
  for (const [t, id, c, ms, r, f, ok] of st.log) rows.push([new Date(t * 1000).toISOString(), id, c, ms, r, ['', 'fast', 'same-side'][f] || '', ok]);
  return rows.map(r => r.join(',')).join('\n') + '\n';
}

// ---------- numbers ----------
const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(x) {
  if (x !== x) return '0';   // never show NaN
  if (!isFinite(x)) return '∞';
  if (x < 0) return '-' + fmt(-x);
  if (x < 10) return (Math.floor(x * 10) / 10).toString();
  if (x < 1000) return Math.floor(x).toString();
  let k = Math.floor(Math.log10(x) / 3);
  if (k >= SUFFIX.length) return x.toExponential(2).replace('+', '');
  if (x / Math.pow(1000, k) >= 999.5 && k + 1 < SUFFIX.length) k++;
  const v = x / Math.pow(1000, k);
  const s = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
  return s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1') + SUFFIX[k];
}
export function fmtTime(secs) {
  secs = Math.round(secs);
  if (secs < 60) return `${secs}s`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ${secs % 60}s`;
  return `${Math.floor(secs / 3600)}h ${Math.floor(secs % 3600 / 60)}m`;
}
