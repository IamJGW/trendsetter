// Trendsetter screen: picking, shop, effects, sound and saving. Rules live in game.js.
import * as G from './game.js';
import { BUILDINGS, UPGRADES, ACHIEVEMENTS, RANKS, RULES as R } from './content.js';
import { drawPair, gridColours, draw } from './art.js';
import { pic, sparkPic, preload, pairUrls, pickImg, pairReady, fetchPairs, pictureFailed } from './art3d.js';

const KEY = 'trendsetter-save-v1';
const $ = id => document.getElementById(id);
let skew = 0;
const now = () => Date.now() + skew;

// ---------- save ----------
let st, resetting = false;
function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
  st = raw ? G.migrate(raw, now()) : G.newState(now(), (Math.random() * 2147483647) | 0);
  return !!raw;
}
function save() {
  if (resetting) return;
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage full or blocked: play on */ }
}

// ---------- sound ----------
// Everything is made here from sine and triangle waves; no files. All notes come from one scale (C major pentatonic),
// so sounds that overlap still agree. Path: note -> master volume -> compressor -> ceiling -> speaker.
const PENTA = [0, 2, 4, 7, 9];
const noteOf = step => 261.63 * Math.pow(2, (Math.floor(step / 5) * 12 + PENTA[step % 5]) / 12);   // step 0 = middle C
const TOP_NOTE = 12;                      // the pick sound stops rising here (a high E)
const WANDER = [12, 10, 11, 9, 12, 11, 10, 11];   // and then strolls among the top notes, so a long streak is not one beep
export const pickStep = streak => streak <= TOP_NOTE + 1 ? Math.max(0, streak - 1) : WANDER[(streak - TOP_NOTE - 2) % WANDER.length];
// Set with tools/soundcheck.py and the owner's audio check (29 Dec 2026): at 2.8 the big moments (rank-up, rebrand, a pile-up)
// measure about -14 LUFS, fast play about -17, true peak -2.5 dB, nothing clips. Higher gains under 1 dB more and starts to squash.
const VOLUME = 2.8;
const CEILING = 0.8;                      // no sample leaves louder than this (about -2 dB)
function ceilingCurve() {                 // straight up to 0.55, then bends gently towards the ceiling
  const n = 2049, c = new Float32Array(n), knee = 0.55, room = CEILING - knee;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1, v = Math.abs(x);
    c[i] = Math.sign(x) * (v <= knee ? v : knee + room * Math.tanh((v - knee) / room));
  }
  return c;
}
// Works on the live context and on an offline one (the sound check renders the same code to a file).
export function buildSound(a) {
  const master = a.createGain(), squeeze = a.createDynamicsCompressor(), top = a.createWaveShaper();
  master.gain.value = VOLUME;
  squeeze.threshold.value = -16; squeeze.knee.value = 12; squeeze.ratio.value = 6; squeeze.attack.value = 0.003; squeeze.release.value = 0.18;
  top.curve = ceilingCurve();
  master.connect(squeeze); squeeze.connect(top); top.connect(a.destination);
  let busy = [], turn = 0, hiss = null;
  const env = (t, dur, vol, attack) => {  // starts and ends at silence, so nothing clicks
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(vol * 0.02, t + dur - 0.015);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(master);
    return g;
  };
  const wave = (f, t, dur, vol, type, to, attack) => {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    o.connect(env(t, dur, vol, attack)); o.start(t); o.stop(t + dur + 0.02);
    busy.push(t + dur);
  };
  // One soft bell: the note, and a quieter octave above that fades sooner.
  const bell = (t, step, at, dur, vol, { type = 'sine', shine = 0.22, attack = 0.006 } = {}) => {
    const f = noteOf(step) * (1 + (Math.random() - 0.5) * 0.004);
    wave(f, t + at, dur, vol, type, 0, attack);
    if (shine) wave(f * 2, t + at, dur * 0.55, vol * shine, 'sine', 0, attack);
  };
  const breeze = (t, dur, vol, from, to) => {   // filtered noise, for Pick Storm
    if (!hiss) {
      hiss = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource(), f = a.createBiquadFilter();
    s.buffer = hiss; s.loop = true;
    f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(f); f.connect(env(t, dur, vol, dur * 0.45)); s.start(t); s.stop(t + dur + 0.02);
    busy.push(t + dur);
  };
  const run = (t, steps, gap, dur, vol, o) => steps.forEach((s, i) => bell(t, s, i * gap, dur, vol, o));
  const sounds = {
    pick: (t, streak = 1) => bell(t, pickStep(streak), 0, 0.17, 0.2 + Math.random() * 0.03, { type: 'triangle', shine: 0.18 }),
    buy: t => {
      const [x, y] = [[3, 5], [4, 6], [5, 8]][turn++ % 3];
      wave(220, t, 0.09, 0.16, 'sine', 120, 0.005);
      bell(t, x, 0.02, 0.12, 0.13); bell(t, y, 0.08, 0.2, 0.14);
    },
    upgrade: t => { run(t, [5, 7, 8], 0.07, 0.24, 0.14); bell(t, 10, 0.21, 0.42, 0.13); },
    right: t => { bell(t, 8, 0, 0.16, 0.17); bell(t, 10, 0.08, 0.38, 0.18, { shine: 0.35 }); },
    wrong: t => { bell(t, 2, 0, 0.16, 0.13, { shine: 0.4, attack: 0.012 }); bell(t, 0, 0.11, 0.26, 0.12, { shine: 0.4, attack: 0.012 }); },
    arrive: t => run(t, [10, 12, 13, 15], 0.075, 0.34, 0.075, { shine: 0.1, attack: 0.012 }),
    frenzy: t => { run(t, [5, 6, 7, 8, 9, 10], 0.05, 0.2, 0.14, { type: 'triangle' }); [5, 7, 8, 10].forEach(s => bell(t, s, 0.32, 0.55, 0.08)); },
    windfall: t => { run(t, [13, 12, 10, 9, 8, 7, 5], 0.055, 0.26, 0.12); bell(t, 0, 0.4, 0.5, 0.14); bell(t, 5, 0.4, 0.6, 0.12); },
    storm: t => { breeze(t, 0.75, 0.2, 500, 2400); run(t, [8, 10, 8, 10, 11, 12], 0.08, 0.2, 0.11); },
    ach: t => { bell(t, 7, 0, 0.18, 0.13); bell(t, 9, 0.09, 0.18, 0.13); bell(t, 12, 0.18, 0.45, 0.12); },
    rank: t => { run(t, [5, 7, 8, 10], 0.11, 0.42, 0.15); [0, 5, 12].forEach(s => bell(t, s, 0.44, 0.8, 0.09)); },
    rebrand: t => { run(t, [0, 3, 5, 7, 8, 10, 12], 0.12, 0.7, 0.12, { attack: 0.015 }); [0, 5, 8, 15].forEach(s => bell(t, s, 0.86, 1.3, 0.07, { attack: 0.03 })); },
    lost: t => { bell(t, 4, 0, 0.2, 0.08, { attack: 0.015 }); bell(t, 2, 0.13, 0.32, 0.07, { attack: 0.015 }); },
  };
  return {
    names: Object.keys(sounds), master,
    play(name, arg, at = a.currentTime + 0.004) {
      busy = busy.filter(end => end > at);
      if (busy.length > 28) return false;  // more than enough at once already
      sounds[name](at, arg);
      return true;
    },
  };
}
let ac = null, sound = null, waiting = null;
// Phones allow sound only from inside a tap, and an iPhone counts the finger lifting, not landing. So every kind of tap
// tries this until the sound is running; a call or a locked screen can pause it, and the next tap starts it again.
function unlock() {
  if (st.opts.muted) return;
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); sound = buildSound(ac); }
    if (ac.state !== 'running') { const p = ac.resume(); if (p && p.then) p.then(playWaiting, () => {}); }
  } catch (e) { if (!sound) ac = null; }   // no sound on this device: play on without it
}
function playWaiting() {
  const w = waiting; waiting = null;
  if (w && performance.now() - w.at < 400) sfx(w.name, w.arg);
}
function sfx(name, arg) {
  if (st.opts.muted || !sound) return;
  try {
    if (ac.state === 'running') sound.play(name, arg);
    else waiting = { name, arg, at: performance.now() };   // only the newest one, so they never pile up
  } catch (e) { /* a sound is never worth stopping play for */ }
}
function hushOrWake() {
  if (!st.opts.muted) { unlock(); if (sound) sound.master.gain.value = VOLUME; sfx('buy'); }
  else if (sound) sound.master.gain.value = 0;   // sounds already on their way go quiet too
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, unlock, true);
const buzz = ms => { if (st.opts.noVibe) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };

// ---------- fx ----------
function floatText(x, y, text, cls = '') {
  const el = document.createElement('div');
  el.className = `float ${cls}`; el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  $('fx').appendChild(el);
  setTimeout(() => el.remove(), 850);
}
function sparks(x, y, n = 18) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'spark'; el.innerHTML = season && i % 3 === 0 ? season.icon : sparkPic(i);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 120;
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${Math.cos(a) * d}px`); el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    $('fx').appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }
}
function banner(text, sub = '') {
  const el = document.createElement('div');
  el.className = 'banner'; el.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}
function toast(html, ms = 2600) {
  const el = document.createElement('div');
  el.className = 'toast'; el.innerHTML = html;
  $('toasts').appendChild(el);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

// ---------- the round ----------
let pair = null, shownAt = 0, busy = false;
const AHEAD = 10;   // rounds of Blender pictures to fetch early (about 7 pictures)
function showRound() {
  pair = G.nextPair(st);
  if (G.isRendered(pair) && !pairReady(pair)) pair = G.drawnInstead(pair);
  fetchPairs(G.comingUp(st, AHEAD));
  const pics = $('pics');
  const q = $('question');
  q.className = pair.kind === 'sharp' ? 'sharp' : pair.viral ? 'viral' : '';
  q.textContent = pair.viral ? `✨ Viral! ${pair.q}` : st.picks === 0 ? 'Tap the one you like better' : pair.q;
  pics.className = `pics ${pair.viral ? 'viral' : ''}`;
  if (pair.kind === 'sharp' && pair.sub === 'grid') {
    pics.classList.add('one');
    const cols = gridColours(pair);
    pics.innerHTML = `<div class="grid" style="grid-template-columns:repeat(${pair.size},1fr)">${cols.map((c, i) => `<button data-i="${i}" style="background:${c}" aria-label="tile ${i + 1}"></button>`).join('')}</div>`;
  } else {
    const svgs = G.isRendered(pair) ? pairUrls(pair).map(pickImg) : drawPair(pair);
    pics.classList.add(svgs.length === 4 ? 'four' : 'two');
    pics.innerHTML = svgs.map((s, i) => `<button class="pic" data-i="${i}" aria-label="picture ${i + 1}">${s}</button>`).join('');
  }
  if (pair.viral) sfx('arrive');
  if (st.picks === 0) {
    const hand = document.createElement('div');
    hand.className = 'hint-hand'; hand.textContent = '👆';
    hand.style.left = '22%'; hand.style.top = '62%';
    $('pics').appendChild(hand);
  }
  shownAt = performance.now();
  busy = false;
}

function choose(i, x, y) {
  if (busy || !pair) return;
  const ms = performance.now() - shownAt;
  if (ms < 180) return;                        // ignore taps carried over from the last round
  busy = true;
  const t = now();
  const p = pair;
  const r = G.pick(st, p, i, t, ms);
  const tiles = [...$('pics').querySelectorAll('[data-i]')];
  let delay = 170;
  if (p.kind === 'sharp') {
    if (r.correct) {
      tiles[i].classList.add('right');
      sfx('right'); buzz(12);
      floatText(x, y, `Sharp! +${G.fmt(r.gain)}`, 'big good');
    } else {
      tiles[i].classList.add('wrong');
      tiles[p.answer].classList.add('answer');
      streakWas = 0;
      sfx('wrong'); buzz([20, 40, 20]);
      floatText(x, y, 'Missed', '');
      delay = 650;
    }
  } else {
    tiles.forEach((el, k) => el.classList.add(k === i ? 'chosen' : 'dropped'));
    sfx('pick', r.streak); buzz(6);
    floatText(x, y, `+${G.fmt(r.gain)}`, r.gain >= G.pickValue(st, t) * 5 ? 'big' : '');
    bump();
    if (r.effect) viral(r, x, y);
  }
  if (r.rankUp) later(() => { sfx('rank'); banner(`${RANKS[G.rank(st)].name}!`, 'New Taste Rank · +10% Hype'); sparks(innerWidth / 2, innerHeight * 0.38, 26); }, 250);
  r.newAch.forEach((a, k) => later(() => { sfx('ach'); toast(`🏆 <b>${a.name}</b> · ${a.desc} +2% Hype`); }, 300 + k * 400));
  hints();
  refreshTop();
  later(showRound, delay);
}
function later(fn, ms) { setTimeout(fn, ms); }
// The Hype star beside the score hops on every pick. Looks only: nothing is earned or timed by it.
function bump() {
  const el = $('hypeIcon'); if (!el) return;
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
function viral(r, x, y) {
  sfx(r.effect); buzz([30, 30, 60]);
  sparks(x, y, 24);
  if (r.effect === 'frenzy') banner('FRENZY!', `Everything ×${R.frenzyMult} for ${R.frenzyMs * G.mods(st).viralDur / 1000}s`);
  else if (r.effect === 'storm') banner('PICK STORM!', `Picks ×${R.stormMult} for ${R.stormMs * G.mods(st).viralDur / 1000}s`);
  else banner('WINDFALL!', `+${G.fmt(r.windfall)} Hype`);
}

// A Blender picture that breaks on screen: swap the round for a drawn one, unless it has just been picked.
$('pics').addEventListener('error', e => {
  if (!e.target || e.target.tagName !== 'IMG') return;
  pictureFailed(e.target.getAttribute('src'));
  if (!busy) showRound();
}, true);
$('pics').addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-i]');
  if (!el) return;
  e.preventDefault();
  choose(+el.dataset.i, e.clientX, e.clientY);
});
document.addEventListener('keydown', e => {
  if (!$('overlay').classList.contains('hidden') || !pair) return;
  const tiles = [...$('pics').querySelectorAll('[data-i]')];
  let i = { ArrowLeft: 0, ArrowRight: 1 }[e.key];
  if (i === undefined && /^[1-9]$/.test(e.key)) i = +e.key - 1;
  if (i === undefined || !tiles[i]) return;
  const b = tiles[i].getBoundingClientRect();
  choose(i, b.left + b.width / 2, b.top + b.height / 2);
});

// ---------- first-time hints ----------
function hints() {
  const h = st.opts.hints || (st.opts.hints = {});
  const say = (id, html, ms = 4200) => { if (!h[id]) { h[id] = true; later(() => toast(html, ms), 350); } };
  if (st.picks === 1) say('first', 'Every pick earns <b>Hype</b>. Keep picking quickly to build a <b>streak</b>.');
  if (st.hype >= BUILDINGS[0].cost) say('shop', 'You can afford a <b>Fan</b>! Tap it in the Shop below. Fans make Hype on their own.');
  if (pair && pair.kind === 'sharp' && st.sharpRight + st.sharpWrong === 1) say('sharp', '<b>Sharp Eye</b> rounds test your eye. Get them right for a big bonus and Taste Rank.');
  if (st.streak >= R.rollAt) say('roll', '🔥 <b>On a roll!</b> With a streak of 10 your buildings make 50% more.');
  if (G.shopUpgrades(st).length) say('upg', 'An <b>Upgrade</b> is ready. Check the Upgrades tab.');
}

// ---------- season ----------
// Dressing by the date: a tint behind the page, a thin edge on the pictures, a few seasonal sparks and one small label.
let season = null;
function dressUp() {
  const s = G.seasonAt(now());
  if (s === season) return;
  season = s;
  const css = document.documentElement.style;
  if (s) { css.setProperty('--season', s.frame); css.setProperty('--glow1', s.glow[0]); css.setProperty('--glow2', s.glow[1]); }
  document.body.classList.toggle('seasonal', !!s);
}
const seasonText = s => `Picks earn ${Math.round((s.pick - 1) * 100)}% more`;

// ---------- top bar and effects ----------
let shownHype = 0, streakWas = 0;
function refreshTop() {
  dressUp();
  const t = now();
  const m = G.mods(st);
  $('hps').textContent = G.fmt(G.hpsAt(st, t, m));
  const r = G.rank(st);
  $('rankName').textContent = RANKS[r].name;
  const nx = RANKS[r + 1];
  $('rankBar').style.width = nx ? `${(100 * (st.xp - RANKS[r].xp) / (nx.xp - RANKS[r].xp)).toFixed(1)}%` : '100%';
  const live = G.liveStreak(st, t);
  if (!live && streakWas >= R.rollAt && !document.hidden) sfx('lost');   // a roll that ran out; a missed Sharp Eye has its own sound
  streakWas = live;
  const cap = m.cap;
  $('streakFill').style.width = `${(100 * Math.min(live, cap) / cap).toFixed(1)}%`;
  const left = live ? Math.max(0, 1 - (t - st.lastPick) / R.streakWindowMs) : 0;
  $('streakClock').style.width = `${(left * 100).toFixed(1)}%`;
  $('streakTxt').textContent = live ? `Streak ${live} · ×${G.streakMult(st, t, m).toFixed(2).replace(/0$/, '')}` : 'Streak 0';
  $('streak').classList.toggle('hot', live >= R.rollAt);
  const fx = [];
  if (G.onRoll(st, t)) fx.push(`<span class="roll">🔥 On a roll · buildings ×${R.rollMult}</span>`);
  if (G.frenzy(st, t)) fx.push(`<span class="frenzy">⚡ Frenzy ×${R.frenzyMult} · ${Math.ceil((st.frenzyUntil - t) / 1000)}s</span>`);
  if (G.storm(st, t)) fx.push(`<span class="storm">🌪️ Pick Storm ×${R.stormMult} · ${Math.ceil((st.stormUntil - t) / 1000)}s</span>`);
  if (season && !fx.length) fx.push(`<span class="season">${season.icon} ${season.name}</span>`);   // steps aside for anything that matters more
  const html = fx.join('');
  if ($('effects').innerHTML !== html) $('effects').innerHTML = html;
  document.body.classList.toggle('frenzy-on', G.frenzy(st, t));
}
function frame() {
  G.tick(st, now());
  const target = st.hype;
  shownHype = Math.abs(target - shownHype) < 1 || target < shownHype ? target : shownHype + (target - shownHype) * 0.25;
  $('hype').textContent = G.fmt(shownHype);
  requestAnimationFrame(frame);
}

// ---------- panel ----------
let tab = 'shop', panelKey = '';
function shopRows() {
  const qty = st.opts.qty;
  const m = G.mods(st);
  let html = `<div class="qty">${[1, 10, 'max'].map(q => `<button data-qty="${q}" class="${qty === q ? 'on' : ''}">${q === 'max' ? 'Max' : `×${q}`}</button>`).join('')}</div>`;
  let shownMystery = false;
  BUILDINGS.forEach((b, i) => {
    if (!G.buildingVisible(st, i)) {
      if (!shownMystery) { shownMystery = true; html += `<div class="row mystery no"><div class="ic">${pic('❓')}</div><div class="mid"><div class="nm">???</div><div class="sub">Keep growing to unlock</div></div><div class="cost">${G.fmt(b.cost)}</div></div>`; }
      return;
    }
    const each = G.buildingHps(st, i, m);
    html += `<button class="row" data-b="${i}"><div class="ic">${pic(b.icon)}</div><div class="mid"><div class="nm">${b.name}</div>` +
      `<div class="sub">${st.owned[i] ? `+${G.fmt(each)}/s each · ${G.fmt(each * st.owned[i])}/s total` : b.blurb}</div></div>` +
      `<div class="cost" data-cost-b="${i}"></div><div class="own">${st.owned[i] || ''}</div></button>`;
  });
  return html;
}
function upgradeRows() {
  const list = G.shopUpgrades(st);
  if (!list.length) return '<div class="empty">No upgrades yet. Buy buildings and keep picking: upgrades appear here.</div>';
  return list.map(u => `<button class="row" data-u="${u.id}"><div class="ic">${pic(u.icon)}</div><div class="mid"><div class="nm">${u.name}</div><div class="sub">${u.desc}</div></div><div class="cost">${G.fmt(u.cost)}</div></button>`).join('');
}
function trophyRows() {
  const n = G.achCount(st);
  return `<div class="sec"><h3>${n} of ${ACHIEVEMENTS.length} trophies</h3><p>Each one adds +2% to all Hype. Now: +${n * 2}%.</p></div><div class="trophies">` +
    ACHIEVEMENTS.map(a => st.ach[a.id]
      ? `<div class="trophy"><b>${pic('🏆')}</b><strong>${a.name}</strong><br>${a.desc}</div>`
      : `<div class="trophy lock"><b>${pic('🔒')}</b>${a.desc}</div>`).join('') + '</div>';
}
function moreRows() {
  const r = G.rank(st), nx = RANKS[r + 1];
  const gain = G.rebrandGain(st);
  const nextAt = Math.pow(st.legacy + 1, 3) * R.rebrandAt;
  const sharpTotal = st.sharpRight + st.sharpWrong;
  return `<div class="sec"><h3>Taste Rank: ${RANKS[r].name}</h3><p>${nx ? `${st.xp} / ${nx.xp} XP to ${nx.name}. Earn XP by getting Sharp Eye rounds right.` : 'The top rank. Legendary taste.'} Each rank adds +10% Hype.</p></div>
  ${season ? `<div class="sec"><h3>${season.icon} ${season.name}</h3><p>${seasonText(season)}. It comes round every year.</p></div>` : ''}
  <div class="sec"><h3>Stats</h3><div class="stats">
    <span>Hype this run</span><span id="s-run">${G.fmt(st.earnedRun)}</span>
    <span>Hype all time</span><span id="s-all">${G.fmt(st.earnedAll)}</span>
    <span>Picks</span><span>${st.picks.toLocaleString()}</span>
    <span>Best streak</span><span>${st.bestStreak}</span>
    <span>Sharp Eye</span><span>${sharpTotal ? `${st.sharpRight} right (${Math.round(100 * st.sharpRight / sharpTotal)}%)` : '–'}</span>
    <span>Viral pairs</span><span>${st.virals}</span>
    <span>Legacy</span><span>${st.legacy} (+${st.legacy * 2}%)</span>
  </div></div>
  <div class="sec"><h3>✨ Rebrand</h3><p>Start over with a new look and keep your rank and trophies. Every Legacy point is +2% Hype forever.</p>
    <p>${gain ? `Rebrand now for <b>${gain}</b> Legacy point${gain > 1 ? 's' : ''}.` : `Unlocks at ${G.fmt(nextAt)} Hype all time (now ${G.fmt(st.earnedAll)}).`}</p>
    <button class="btn" data-act="rebrand" ${gain ? '' : 'disabled'}>Rebrand</button></div>
  <div class="sec"><h3>Settings</h3><p><button class="btn alt small" data-act="mute">${st.opts.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
    <button class="btn alt small" data-act="vib">${st.opts.noVibe ? '📴 Vibration off' : '📳 Vibration on'}</button></p></div>
  <div class="sec"><h3>About your picks</h3><p>Some pairs are real design choices for makers. For now that is only our own studio (the "for this game" pairs). Your picks help us choose. Your picks stay on this device. No account, no personal details, nothing sold.</p>
    <p><button class="btn alt small" data-act="csv">Download my picks (${st.log.length})</button></p></div>
  <div class="sec"><h3>Start over</h3><p>Wipes everything on this device, including rank and trophies.</p><button class="btn alt small" data-act="reset">Reset game</button></div>`;
}
function renderPanel(force = false) {
  const key = tab + '|' + (tab === 'shop' ? st.owned.join(',') + st.opts.qty + BUILDINGS.map((_, i) => G.buildingVisible(st, i) ? 1 : 0).join('') + Object.keys(st.upgrades).length
    : tab === 'upgrades' ? G.shopUpgrades(st).map(u => u.id).join(',')
    : tab === 'trophies' ? G.achCount(st)
    : `${G.rebrandGain(st)}|${st.picks >> 4}|${st.opts.muted}|${st.opts.noVibe}|${G.rank(st)}|${season ? season.id : ''}`);
  if (force || key !== panelKey) {
    panelKey = key;
    $('panel').innerHTML = { shop: shopRows, upgrades: upgradeRows, trophies: trophyRows, more: moreRows }[tab]();
  }
  updatePanel();
}
function updatePanel() {
  const qty = st.opts.qty;
  document.querySelectorAll('[data-b]').forEach(el => {
    const i = +el.dataset.b;
    const n = qty === 'max' ? Math.max(1, G.maxAffordable(st, i)) : qty;
    const c = G.buildingCost(st, i, n);
    const can = st.hype >= c;
    el.classList.toggle('no', !can); el.classList.toggle('yes', can);
    const cost = el.querySelector('[data-cost-b]');
    const txt = `${n > 1 ? `×${n} ` : ''}${G.fmt(c)}`;
    if (cost.textContent !== txt) cost.textContent = txt;
  });
  document.querySelectorAll('[data-u]').forEach(el => {
    const u = UPGRADES.find(x => x.id === el.dataset.u);
    const can = st.hype >= u.cost;
    el.classList.toggle('no', !can); el.classList.toggle('yes', can);
  });
  const ups = G.shopUpgrades(st).filter(u => st.hype >= u.cost).length;
  const bs = BUILDINGS.filter((b, i) => G.buildingVisible(st, i) && st.hype >= G.buildingCost(st, i)).length;
  badge('shop', tab !== 'shop' && bs ? bs : 0);
  badge('upgrades', ups);
  badge('more', G.rebrandGain(st) ? '!' : 0);
  if (tab === 'more' && $('s-run')) { $('s-run').textContent = G.fmt(st.earnedRun); $('s-all').textContent = G.fmt(st.earnedAll); }
}
function badge(id, v) { const el = $(`badge-${id}`); el.textContent = v || ''; el.classList.toggle('show', !!v); }

$('tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  tab = b.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
  renderPanel(true);
});
$('panel').addEventListener('click', e => {
  const q = e.target.closest('[data-qty]');
  if (q) { st.opts.qty = q.dataset.qty === 'max' ? 'max' : +q.dataset.qty; renderPanel(true); return; }
  const b = e.target.closest('[data-b]');
  if (b) {
    const i = +b.dataset.b;
    const n = st.opts.qty === 'max' ? G.maxAffordable(st, i) : st.opts.qty;
    if (n >= 1 && G.buyBuilding(st, i, n)) { bought(b, `+${n} ${BUILDINGS[i].name}${n > 1 ? 's' : ''}`); }
    return;
  }
  const u = e.target.closest('[data-u]');
  if (u) { const up = UPGRADES.find(x => x.id === u.dataset.u); if (G.buyUpgrade(st, up.id)) { bought(u, up.name); } return; }
  const act = e.target.closest('[data-act]');
  if (act) action(act.dataset.act);
});
function bought(el, label) {
  sfx(el.dataset.u !== undefined ? 'upgrade' : 'buy'); buzz(8);
  const r = el.getBoundingClientRect();
  floatText(r.left + r.width / 2, r.top + 10, label, 'good');
  G.checkAchievements(st).forEach((a, k) => later(() => { sfx('ach'); toast(`🏆 <b>${a.name}</b> · ${a.desc} +2% Hype`); }, 200 + k * 400));
  hints();
  renderPanel(true);
  const again = document.querySelector(el.dataset.b !== undefined ? `[data-b="${el.dataset.b}"]` : '[data-u]');
  if (again) { again.classList.add('flash'); setTimeout(() => again.classList.remove('flash'), 180); }
  save();
}
function action(a) {
  if (a === 'mute') { st.opts.muted = !st.opts.muted; $('mute').textContent = st.opts.muted ? '🔇' : '🔊'; hushOrWake(); renderPanel(true); }
  if (a === 'vib') { st.opts.noVibe = !st.opts.noVibe; renderPanel(true); }
  if (a === 'csv') {
    const blob = new Blob([G.picksCsv(st)], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = 'trendsetter-picks.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  if (a === 'rebrand') {
    const g = G.rebrandGain(st);
    modal(`<h2>✨ Rebrand?</h2><p>Your Hype, buildings and upgrades reset. You keep your Taste Rank and trophies, and gain <b>${g}</b> Legacy (+${g * 2}% Hype forever).</p>
      <div class="btns"><button class="btn alt" data-close>Not yet</button><button class="btn" data-go="rebrand">Rebrand</button></div>`);
  }
  if (a === 'reset') modal(`<h2>Reset everything?</h2><p>This wipes your whole game on this device. It cannot be undone.</p>
      <div class="btns"><button class="btn alt" data-close>Keep playing</button><button class="btn" data-go="reset">Wipe it</button></div>`);
}

// ---------- overlays ----------
function modal(html) { $('overlay').innerHTML = `<div class="card">${html}</div>`; $('overlay').classList.remove('hidden'); }
function closeModal() { $('overlay').classList.add('hidden'); $('overlay').innerHTML = ''; }
$('overlay').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { closeModal(); return; }
  const go = e.target.closest('[data-go]');
  if (!go) return;
  if (go.dataset.go === 'start') { st.opts.seenIntro = true; save(); closeModal(); shownAt = performance.now(); }
  if (go.dataset.go === 'rebrand') {
    const g = G.rebrand(st, now());
    streakWas = 0;
    closeModal();
    if (g) { sfx('rebrand'); banner('REBRANDED!', `+${g} Legacy · +${st.legacy * 2}% Hype forever`); sparks(innerWidth / 2, innerHeight * 0.4, 30); }
    save(); renderPanel(true); refreshTop();
  }
  if (go.dataset.go === 'reset') { resetting = true; localStorage.removeItem(KEY); location.reload(); }
});
$('rankChip').addEventListener('click', () => document.querySelector('[data-tab="more"]').click());
$('mute').addEventListener('click', () => action('mute'));

function intro() {
  const demo = [draw('logo', 9201, { base: 9201, name: 'Trendsetter' }), draw('icon', 9101)];
  modal(`<div class="logo-demo">${demo.map(s => `<div>${s}</div>`).join('')}</div>
    <h1>Trendsetter</h1>
    <p>Tap the picture you like. Quick picks build a streak, Hype hires fans, and fans build an empire of taste.</p>
    <div class="btns"><button class="btn" data-go="start">Start picking</button></div>
    <p class="note">Some pairs are real design choices for makers (for now, only our own studio). Your picks help them choose. No account, nothing personal collected.</p>`);
}
function welcomeBack(r) {
  modal(`<h2>Welcome back!</h2><p>You were away ${G.fmtTime(r.secs)}${r.capped ? ` (fans work up to ${r.hours} hours)` : ''}. While you were gone your fans made</p>
    <div class="big">${pic('⭐', 'inl')}+${G.fmt(r.got)} Hype</div><p>Away earnings run at ${Math.round(r.rate * 100)}% speed. Picking is always faster.</p>
    <div class="btns"><button class="btn" data-close>Let's go</button></div>`);
}

// ---------- start ----------
const had = load();
preload();
$('mute').textContent = st.opts.muted ? '🔇' : '🔊';
if (had && now() - st.last > 60e3) {
  const r = G.applyAway(st, now());
  G.checkAchievements(st);
  if (r.got >= 1) welcomeBack(r);
} else G.tick(st, now());
if (!st.opts.seenIntro) intro();
// Blender pictures in the very first round get a moment to arrive, so a reload shows the same pair; then play starts anyway.
if (typeof Image !== 'undefined' && G.isRendered(G.nextPair(st))) {
  const start = () => { if (!pair) showRound(); };
  fetchPairs([G.nextPair(st)]).then(start);
  setTimeout(start, 900);
} else showRound();
refreshTop();
renderPanel(true);
shownHype = st.hype;
requestAnimationFrame(frame);
setInterval(() => { refreshTop(); renderPanel(); }, 250);
setInterval(save, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { const r = now() - st.last; if (r > 60e3) { const a = G.applyAway(st, now()); if (a.got >= 1) welcomeBack(a); } } });
window.addEventListener('pagehide', save);

// For testing in the browser: __ts.st is the live save; __ts.skew(ms) moves the clock forward.
window.__ts = {
  G, get st() { return st; }, set st(v) { st = v; save(); renderPanel(true); refreshTop(); }, save, showRound,
  skew(ms) { skew += ms; }, get pair() { return pair; }, choose, renderPanel, buildSound,
  reset() { resetting = true; localStorage.removeItem(KEY); location.reload(); },
};
