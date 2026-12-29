// Trendsetter content: buildings, upgrades, ranks, achievements, picture families and studio picks.
// Numbers here are the economy. Re-run `jsc -m tests/robot.js` after changing any of them.

export const BUILDINGS = [
  { id: 'fan',       name: 'Fan',           icon: '👏', cost: 15,     hps: 0.1,   blurb: 'Claps for everything you pick.' },
  { id: 'reposter',  name: 'Reposter',      icon: '🔁', cost: 110,    hps: 1,     blurb: 'Shares your picks with their friends.' },
  { id: 'blog',      name: 'Blog',          icon: '✍️', cost: 1200,   hps: 8,     blurb: 'Writes long posts about your taste.' },
  { id: 'podcast',   name: 'Podcast',       icon: '🎙️', cost: 13000,  hps: 50,    blurb: 'Two hosts argue about your picks weekly.' },
  { id: 'billboard', name: 'Billboard',     icon: '🪧', cost: 150e3,  hps: 280,   blurb: 'Your favourite pick, forty feet tall.' },
  { id: 'magazine',  name: 'Magazine',      icon: '📰', cost: 1.7e6,  hps: 1500,  blurb: 'A glossy cover story every month.' },
  { id: 'tv',        name: 'TV Channel',    icon: '📺', cost: 2.1e7,  hps: 8500,  blurb: 'Round-the-clock taste news.' },
  { id: 'fashion',   name: 'Fashion House', icon: '👗', cost: 2.8e8,  hps: 50e3,  blurb: 'Turns your picks into next season.' },
  { id: 'satellite', name: 'Satellite',     icon: '🛰️', cost: 4e9,    hps: 320e3, blurb: 'Beams your taste to every screen.' },
  { id: 'lab',       name: 'Trend Lab',     icon: '🔮', cost: 6e10,   hps: 2.1e6, blurb: 'Knows what the world will like next year.' },
];
export const COST_GROWTH = 1.15;

// Taste Rank: earned from Sharp Eye XP. Each rank is +10% to everything.
export const RANKS = [
  { name: 'Newcomer',    xp: 0 },
  { name: 'Spotter',     xp: 25 },
  { name: 'Tastemaker',  xp: 75 },
  { name: 'Curator',     xp: 175 },
  { name: 'Influencer',  xp: 350 },
  { name: 'Trendsetter', xp: 650 },
  { name: 'Icon',        xp: 1150 },
  { name: 'Legend',      xp: 2000 },
];

// Upgrades. effect kinds: bmult (building x2), pickx (picks x n), pickpct (picks earn +p of Hype/sec),
// cap (streak cap), viral (viral more often), viraldur (effects last longer), sharp (Sharp Eye reward x n),
// awayrate, awayhours. `need` decides when it shows in the shop.
const TIER_OWNED = [1, 10, 25, 50, 100, 150, 200];
const TIER_COST = [10, 50, 500, 5e4, 5e6, 5e8, 5e10];
const TIER_WORDS = ['Buzz', 'Following', 'Crowd', 'Movement', 'Craze', 'Phenomenon', 'Era'];
export const UPGRADES = [];
BUILDINGS.forEach((b, bi) => TIER_OWNED.forEach((owned, t) => UPGRADES.push({
  id: `${b.id}-${t}`, name: `${b.name} ${TIER_WORDS[t]}`, icon: b.icon, cost: b.cost * TIER_COST[t],
  desc: `${b.name}s make twice as much Hype.`, effect: { kind: 'bmult', b: bi }, need: { building: bi, owned },
})));
UPGRADES.push(
  { id: 'eye-1', name: 'Good Eye',    icon: '👁️', cost: 100,   desc: 'Picks are worth twice as much.', effect: { kind: 'pickx', x: 2 }, need: { picks: 20 } },
  { id: 'eye-2', name: 'Great Eye',   icon: '👁️', cost: 1500,  desc: 'Picks are worth twice as much.', effect: { kind: 'pickx', x: 2 }, need: { picks: 150 } },
  { id: 'eye-3', name: 'Eagle Eye',   icon: '🦅', cost: 40e3,  desc: 'Picks are worth twice as much.', effect: { kind: 'pickx', x: 2 }, need: { picks: 500 } },
  { id: 'eye-4', name: 'Hawk Eye',    icon: '🦅', cost: 2e6,   desc: 'Picks are worth twice as much.', effect: { kind: 'pickx', x: 2 }, need: { picks: 1500 } },
  { id: 'pct-1', name: 'Word of Mouth', icon: '💬', cost: 1e4,  desc: 'Each pick also earns 1% of your Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 20 } },
  { id: 'pct-2', name: 'Group Chat',    icon: '💬', cost: 5e5,  desc: 'Each pick earns another 1% of Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 500 } },
  { id: 'pct-3', name: 'Hashtag',       icon: '#️⃣', cost: 5e7,  desc: 'Each pick earns another 1% of Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 2e4 } },
  { id: 'pct-4', name: 'Trending Tab',  icon: '📈', cost: 5e9,  desc: 'Each pick earns another 1% of Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 1e6 } },
  { id: 'pct-5', name: 'Front Page',    icon: '🗞️', cost: 5e11, desc: 'Each pick earns another 1% of Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 5e7 } },
  { id: 'pct-6', name: 'Zeitgeist',     icon: '🌐', cost: 5e13, desc: 'Each pick earns another 1% of Hype per second.', effect: { kind: 'pickpct', p: 0.01 }, need: { hps: 2e9 } },
  { id: 'cap-1', name: 'Hot Hand',      icon: '🔥', cost: 2500,  desc: 'Streaks can climb to x2.5.', effect: { kind: 'cap', cap: 30 }, need: { best: 20 } },
  { id: 'cap-2', name: 'On Fire',       icon: '🔥', cost: 2e6,   desc: 'Streaks can climb to x3.', effect: { kind: 'cap', cap: 40 }, need: { best: 30 } },
  { id: 'cap-3', name: 'Unstoppable',   icon: '☄️', cost: 2e9,   desc: 'Streaks can climb to x4.', effect: { kind: 'cap', cap: 60 }, need: { best: 40 } },
  { id: 'viral-1', name: 'Lucky Break', icon: '🍀', cost: 1e5,   desc: 'Viral pairs turn up more often.', effect: { kind: 'viral' }, need: { virals: 1 } },
  { id: 'viral-2', name: 'Going Viral', icon: '✨', cost: 1e7,   desc: 'Viral effects last twice as long.', effect: { kind: 'viraldur' }, need: { virals: 3 } },
  { id: 'sharp-1', name: 'Fine Detail', icon: '🔍', cost: 5e4,   desc: 'Sharp Eye pays twice as much.', effect: { kind: 'sharp', x: 2 }, need: { sharp: 25 } },
  { id: 'sharp-2', name: 'Pixel Perfect', icon: '🔬', cost: 5e7, desc: 'Sharp Eye pays twice as much.', effect: { kind: 'sharp', x: 2 }, need: { sharp: 150 } },
  { id: 'away-1', name: 'Night Shift',  icon: '🌙', cost: 1e8,   desc: 'Earn 75% while away (was 50%).', effect: { kind: 'awayrate', rate: 0.75 }, need: { hps: 5000 } },
  { id: 'away-2', name: 'Time Zones',   icon: '🌍', cost: 1e10,  desc: 'Away earnings last 24 hours (was 12).', effect: { kind: 'awayhours', hours: 24 }, need: { hps: 1e5 } },
);

// Achievements: each one adds +2% Hype.
const short = n => n >= 1e15 ? `${n / 1e15} quadrillion` : n >= 1e12 ? `${n / 1e12} trillion` : n >= 1e9 ? `${n / 1e9} billion`
  : n >= 1e6 ? `${n / 1e6} million` : n.toLocaleString('en-US');
const big = [[1e2, 'First Buzz'], [1e3, 'Noticed'], [1e4, 'Talked About'], [1e5, 'Local Legend'], [1e6, 'Millionaire of Hype'],
  [1e7, 'Citywide'], [1e8, 'Nationwide'], [1e9, 'Billion Strong'], [1e10, 'Global'], [1e11, 'Unmissable'],
  [1e12, 'Trillionaire of Taste'], [1e13, 'Planetary'], [1e15, 'Cosmic']];
export const ACHIEVEMENTS = [
  ...big.map(([n, name]) => ({ id: `earn-${n}`, name, desc: `Earn ${short(n)} Hype in total.`, stat: 'earnedAll', at: n })),
  ...[[100, 'Picky'], [1000, 'Very Picky'], [5000, 'Connoisseur'], [25000, 'Taste Machine']]
    .map(([n, name]) => ({ id: `picks-${n}`, name, desc: `Make ${short(n)} picks.`, stat: 'picks', at: n })),
  ...[[25, 'Warming Up'], [50, 'Blazing'], [100, 'Inferno']]
    .map(([n, name]) => ({ id: `streak-${n}`, name, desc: `Reach a streak of ${n}.`, stat: 'bestStreak', at: n })),
  ...[[10, 'Sharp'], [100, 'Razor Sharp'], [500, 'Hawk-Eyed']]
    .map(([n, name]) => ({ id: `sharp-${n}`, name, desc: `Get ${n} Sharp Eye checks right.`, stat: 'sharpRight', at: n })),
  ...[[50, 'Fan Club'], [100, 'Entourage'], [250, 'Empire'], [500, 'Conglomerate']]
    .map(([n, name]) => ({ id: `owned-${n}`, name, desc: `Own ${n} buildings.`, stat: 'owned', at: n })),
  ...[[1, 'Gone Viral'], [10, 'Serial Viral'], [50, 'Internet Famous']]
    .map(([n, name]) => ({ id: `viral-${n}`, name, desc: `Trigger ${n} viral pairs.`, stat: 'virals', at: n })),
  ...[[3, 'Curator'], [5, 'Trendsetter'], [7, 'Legend']]
    .map(([n, name]) => ({ id: `rank-${n}`, name: `Rank: ${name}`, desc: `Reach the rank of ${name}.`, stat: 'rank', at: n })),
  ...[[10, 'Ticking Over'], [1000, 'Humming'], [1e5, 'Roaring'], [1e7, 'Unstoppable Force']]
    .map(([n, name]) => ({ id: `hps-${n}`, name, desc: `Make ${short(n)} Hype per second.`, stat: 'hps', at: n })),
  ...[[1, 'New Look'], [5, 'Reinvented']]
    .map(([n, name]) => ({ id: `rebrand-${n}`, name, desc: `Rebrand ${n} time${n > 1 ? 's' : ''}.`, stat: 'rebrands', at: n })),
  { id: 'lab-1', name: 'Future Seer', desc: 'Own a Trend Lab.', stat: 'labs', at: 1 },
];

export const RULES = {
  streakWindowMs: 3000,     // pick again within this to keep the streak
  streakStep: 0.05,         // each streak step adds this to the pick multiplier
  baseCap: 20,              // streak steps that count before upgrades (x2)
  rollAt: 10,               // streak that sets buildings "on a roll"
  rollMult: 1.5,
  rankBonus: 0.10, achBonus: 0.02, legacyBonus: 0.02,
  sharpEvery: [5, 8],       // a Sharp Eye check every 5 to 8 picks
  sharpPicks: 10,           // a right answer pays this many picks
  quadChance: 0.15,         // a taste round shows four pictures instead of two
  studioEvery: 12,          // roughly one studio pick in this many taste rounds while any are unanswered
  viralMinPicks: 90, viralChance: 0.02, viralMinPicksUp: 60, viralChanceUp: 0.03,
  frenzyMult: 7, frenzyMs: 30000, stormMult: 10, stormMs: 15000,
  windfallBank: 0.15, windfallSecs: 900,
  awayRate: 0.5, awayHours: 12,
  rebrandAt: 1e12,          // Legacy points = floor(cbrt(all-time Hype / this))
  spamMs: 300, sameSideRun: 10,
  logMax: 4000,
};

// Picture families for taste rounds. The question shows once, big, above the pictures.
export const FAMILIES = [
  { id: 'logo',    q: 'Which logo is better?' },
  { id: 'palette', q: 'Which colours go together?' },
  { id: 'icon',    q: 'Which app would you tap?' },
  { id: 'poster',  q: 'Which poster grabs you?' },
  { id: 'pattern', q: 'Which pattern would you wear?' },
  { id: 'badge',   q: 'Which sticker would you keep?' },
  { id: 'sneaker', q: 'Which sneakers would you wear?' },
  { id: 'cake',    q: 'Which cake looks tastier?' },
  { id: 'lamp',    q: 'Which lamp would you take home?' },
];
// Families that are Blender pictures (tools/blender/picks.py), and how many of each exist: art3d/pick-<family>-00.webp
// and so on. Every saved pick points at these numbers, so never change a count or an order: add a new family instead.
export const RENDERED = { sneaker: 24, cake: 24, lamp: 24 };
export const RENDERED_SCHEMES = 12;   // colour schemes in each family; which picture has which is mix() in picks.py

// Seasons: a little dressing by the date on the player's device, every year. `from` and `to` are [month, day], both days
// included, and may run over New Year. Nothing about a season is saved. A new one is one more row; rows must not overlap.
// `frame` is the edge of the pictures and `glow` the two lights behind the page. `pick` multiplies picks: keep it tiny,
// and run tests/robot.js, which plays the pacing check inside a season too.
export const SEASONS = [
  { id: 'winter', name: 'Winter Glow',  icon: '❄️', from: [12, 20], to: [1, 10], frame: '#bfe6ff', glow: ['#7cc8ff', '#c9b6ff'], pick: 1.05 },
  { id: 'spring', name: 'Spring Bloom', icon: '🌸', from: [3, 20],  to: [4, 10], frame: '#ffc9de', glow: ['#ff9ec7', '#a8e6b0'], pick: 1.05 },
  { id: 'summer', name: 'Summer Sun',   icon: '☀️', from: [6, 20],  to: [7, 10], frame: '#ffe08a', glow: ['#ffc24d', '#ff8f6b'], pick: 1.05 },
];

// Studio picks: real choices the studio wants answered (customer zero). Each is asked once per player.
export const STUDIO_PAIRS = [
  { id: 'studio-icon-a', q: 'Which icon for this game?', family: 'icon', seeds: [9101, 9102] },
  { id: 'studio-icon-b', q: 'Which icon for this game?', family: 'icon', seeds: [9103, 9104] },
  { id: 'studio-logo-a', q: 'Which logo for "Trendsetter"?', family: 'logo', seeds: [9201, 9202], name: 'Trendsetter' },
  { id: 'studio-logo-b', q: 'Which logo for "Trendsetter"?', family: 'logo', seeds: [9203, 9204], name: 'Trendsetter' },
  { id: 'studio-colours', q: 'Which colours for this game?', family: 'palette', seeds: [9301, 9302] },
  { id: 'studio-scrap', q: 'Which logo for "Scrapyard Titans"?', family: 'logo', seeds: [9401, 9402], name: 'Scrapyard Titans' },
];

export const SYLLABLES = ['zo', 'ra', 'vi', 'lu', 'ko', 'ne', 'mi', 'ta', 'po', 'qui', 'zen', 'bly', 'tro', 'vex', 'nova', 'ly', 'fi', 'oo', 'ka', 'dri', 'ste', 'mo', 'pa', 'ru'];
export const WORDS = ['FRESH', 'LAUNCH', 'SALE', 'BOLD', 'NEW', 'DROP', 'LIVE', 'GLOW', 'WILD', 'PURE', 'RISE', 'POP', 'NOW', 'VIBE', 'WAVE', 'SPARK'];
