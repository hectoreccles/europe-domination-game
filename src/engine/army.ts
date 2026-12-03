// @ts-nocheck: typed in a later pass
// Troop kinds, matchups, and arithmetic on armies (a map of kind to count).
import { CFG } from './config.ts';

// Every army is a tally of men by kind. att / def: the strength of one man of quality 0 when attacking or defending.
// coh: cohesion, how well the kind holds together; poor cohesion fights a little worse and dies first.
// cost: gold at quality 0. up: upkeep as a multiple of CFG.upkeep. horse: mounted, so it gets away more easily.
// biome-ignore format: aligned table
export const UNITS = {
  peas:  { name: 'Peasants',      one: 'peasant',        att: 0.5, def: 0.6, coh: 0.2, cost: 2,  up: 0.5, horse: false, blurb: 'Levies with farm tools. Cheap and weak, the first to run, and helpless against horsemen.' },
  spear: { name: 'Spearmen',      one: 'spearman',       att: 0.8, def: 1.2, coh: 0.7, cost: 4,  up: 1,   horse: false, blurb: 'Steady foot, far better holding a wall than storming one. The answer to cavalry.' },
  bow:   { name: 'Archers',       one: 'archer',         att: 0.7, def: 1.3, coh: 0.6, cost: 5,  up: 1,   horse: false, blurb: 'Deadly from walls against foot, but ridden down by cavalry and weak in the attack.' },
  maa:   { name: 'Men-at-arms',   one: 'man-at-arms',    att: 1.3, def: 1.3, coh: 0.9, cost: 7,  up: 1.5, horse: false, blurb: 'Armoured foot, as good in attack as in defence, and little troubled by arrows.' },
  lcav:  { name: 'Light cavalry', one: 'light horseman', att: 1.1, def: 0.8, coh: 0.7, cost: 6,  up: 1.5, horse: true,  blurb: 'Fast riders who run down archers and peasants, but break on a spear wall.' },
  harch: { name: 'Horse archers', one: 'horse archer',   att: 1.2, def: 0.9, coh: 0.7, cost: 7,  up: 2,   horse: true,  blurb: 'Skirmishers who wear foot down from the saddle. Wary of knights.' },
  cav:   { name: 'Knights',       one: 'knight',         att: 2.2, def: 1.4, coh: 0.9, cost: 11, up: 2.5, horse: true,  blurb: 'The hammer. They crush archers, peasants and most foot, but spearmen stop them cold.' }
};
export const KINDS = Object.keys(UNITS); // the kinds that can be raised
// A court's leader: one man, never raised or paid, who fights as CFG.leaderKnights knights.
UNITS.lead = {
  name: 'Leader',
  one: 'leader',
  coh: 1,
  cost: 0,
  up: 0,
  horse: true,
  leader: true,
  blurb: 'The ruler in person.',
  get att() {
    return UNITS.cav.att * CFG.leaderKnights;
  },
  get def() {
    return UNITS.cav.def * CFG.leaderKnights;
  },
};
export const ALL_KINDS = KINDS.concat(['lead']);
// How hard each kind fights each other kind: the row fights, the column is fought. 1 is even.
// biome-ignore format: aligned table
export const VS = {
  peas:  { peas: 1.0, spear: 0.9, bow: 0.9, maa: 0.8, lcav: 0.6, harch: 0.6, cav: 0.5 },
  spear: { peas: 1.1, spear: 1.0, bow: 0.8, maa: 0.9, lcav: 1.5, harch: 1.3, cav: 1.5 },
  bow:   { peas: 1.4, spear: 1.2, bow: 1.0, maa: 0.7, lcav: 1.0, harch: 1.0, cav: 0.6 },
  maa:   { peas: 1.4, spear: 1.1, bow: 1.3, maa: 1.0, lcav: 0.9, harch: 0.8, cav: 0.9 },
  lcav:  { peas: 1.5, spear: 0.6, bow: 1.6, maa: 0.7, lcav: 1.0, harch: 1.2, cav: 0.7 },
  harch: { peas: 1.5, spear: 1.3, bow: 1.1, maa: 1.1, lcav: 0.9, harch: 1.0, cav: 0.8 },
  cav:   { peas: 2.0, spear: 0.6, bow: 2.0, maa: 1.0, lcav: 1.3, harch: 1.3, cav: 1.0 }
};
VS.lead = {};
for (const vk in VS.cav) VS.lead[vk] = VS.cav[vk];
ALL_KINDS.forEach((k) => {
  VS[k].lead = VS[k].cav;
});
VS.lead.lead = 1;
export const REBEL_MIX = { peas: 0.85, spear: 0.15 };
export const DEFAULT_MIX = { spear: 0.35, bow: 0.25, maa: 0.2, cav: 0.15, lcav: 0.05 };
// What the computer raises to hold a province, and to take one.
export const MIX_DEFEND = { spear: 0.4, bow: 0.35, maa: 0.15, cav: 0.1 };
export const MIX_ATTACK = { maa: 0.3, cav: 0.3, spear: 0.2, lcav: 0.1, harch: 0.1 };
// The order in which the computer sends kinds out to attack: the best attackers first, the best defenders stay.
export const ATTACKERS = ['cav', 'maa', 'harch', 'lcav', 'spear', 'bow', 'peas'];

export function total(u) {
  let n = 0;
  for (const k in u) n += u[k] || 0;
  return n;
}
export function copyArmy(u) {
  const r = {};
  for (const k in u) if (u[k] > 0) r[k] = u[k];
  return r;
}
export function addArmy(a, b) {
  for (const k in b) if (b[k]) a[k] = (a[k] || 0) + b[k];
  return a;
}
export function subArmy(a, b) {
  for (const k in b)
    if (b[k]) {
      a[k] = (a[k] || 0) - b[k];
      if (a[k] <= 0) delete a[k];
    }
  return a;
}
// n men spread over shares by kind, largest remainder first.
export function mixArmy(mix, n) {
  let tot = 0,
    r = {},
    rem = [],
    got = 0;
  for (const k in mix) tot += mix[k];
  if (!tot || n <= 0) return r;
  KINDS.forEach((k) => {
    if (!mix[k]) return;
    const x = (n * mix[k]) / tot,
      f = Math.floor(x);
    if (f) r[k] = f;
    got += f;
    rem.push([k, x - f]);
  });
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0; got < n && rem.length; i = (i + 1) % rem.length) {
    r[rem[i][0]] = (r[rem[i][0]] || 0) + 1;
    got++;
  }
  return r;
}
// n men drawn from u in its own proportions.
export function drawArmy(u, n) {
  const m = total(u);
  if (n >= m) return copyArmy(u);
  if (n <= 0) return {};
  let r = {},
    rem = [],
    got = 0;
  ALL_KINDS.forEach((k) => {
    if (!u[k]) return;
    const x = (u[k] * n) / m,
      f = Math.floor(x);
    if (f) r[k] = f;
    got += f;
    rem.push([k, x - f]);
  });
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0; got < n && i < rem.length; i++) {
    r[rem[i][0]] = (r[rem[i][0]] || 0) + 1;
    got++;
  }
  return r;
}
export function syncMen(p) {
  p.men = total(p.u);
}
// "12 spearmen, 4 knights"
export function describe(u) {
  const parts = [];
  ALL_KINDS.forEach((k) => {
    if (u[k] > 0) parts.push(`${u[k]} ${u[k] === 1 ? UNITS[k].one : UNITS[k].name.toLowerCase()}`);
  });
  return parts.join(', ');
}
// The three ready-made mixes a player can recruit by. Offensive is mostly knights and men-at-arms, Defensive
// mostly spearmen and archers, each with a fifth of the faction's own taste; Balanced is that taste alone.
export const PRESETS = ['offensive', 'balanced', 'defensive'];
export const PRESET_ATTACK = { cav: 0.35, maa: 0.35, spear: 0.15, lcav: 0.1, harch: 0.05 },
  PRESET_DEFEND = { spear: 0.4, bow: 0.4, maa: 0.1, cav: 0.1 };
export function blendMix(base, own, w) {
  w = w == null ? 0.6 : w;
  const mix = {};
  KINDS.forEach((k) => {
    const v = w * (base[k] || 0) + (1 - w) * (own[k] || 0);
    if (v > 0) mix[k] = v;
  });
  return mix;
}
export function presetMix(G, f, name) {
  const F = G.factions[f],
    own = F.pers.mix || DEFAULT_MIX;
  return ownMix(
    F,
    name === 'offensive' ? blendMix(PRESET_ATTACK, own, 0.8) : name === 'defensive' ? blendMix(PRESET_DEFEND, own, 0.8) : copyArmy(own),
  );
}
// Only the Muslim powers, the Byzantines and the Polish raise horse archers. Nobody raises a leader.
export function canRaise(F, k) {
  return !!UNITS[k] && k !== 'lead' && (k !== 'harch' || !!(F.pers && F.pers.horseArchers));
}
export function ownMix(F, mix) {
  const r = {};
  for (const k in mix) if (mix[k] > 0 && canRaise(F, k)) r[k] = mix[k];
  return r;
}
