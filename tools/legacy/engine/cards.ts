// Fortune cards: drawing, holding, playing and their effects.

import { aiv } from './ai/brains.ts';
import { addArmy, canRaise, copyArmy, describe, drawArmy, KINDS, mixArmy, presetMix, subArmy, syncMen, total, UNITS } from './army.ts';
import { merge } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { formAlliance, makePeace } from './diplomacy.ts';
import { leaderAt } from './leaders.ts';
import {
  allied,
  allies,
  armyCost,
  atWar,
  borders,
  enemies,
  factionStrength,
  fname,
  grossIncome,
  hostile,
  income,
  keepShare,
  log,
  owned,
  size,
  taxBase,
  taxFreeOf,
  taxRate,
  unitCost,
} from './queries.ts';
import type { Army, Card, FactionId, GameState, Kind, ProvIndex, Province } from './types.ts';
import { clamp } from './util.ts';

// Each court that plays cards picks one of CFG.cardOffer at the start. Afterwards every battle its leader
// fights and wins, against a court or the rebels, offers another choice of CFG.cardOffer, and so does a province
// whose garrison fell back before his attack. A card picked goes into the court's hand, which holds at most CFG.handMax.
// Cards come in three sorts (CARD_SORT):
//   tactic  played when you choose, then gone;
//   timed   played when you choose, then works for a number of turns, freeing its place in the hand;
//   edict   works for as long as it is held, and takes up a place in the hand while it does.
// F.held: the cards in hand. F.hand: the cards played, the timed ones counting down (left).
export const CARD_TYPES: string[] = [
  'land',
  'garrison',
  'gold',
  'boost',
  'ally',
  'troops',
  'charter',
  'guild',
  'guard',
  'pilgrim',
  'merc',
  'tithe',
  'plague',
  'truce',
  'harvest',
  'fortify',
  'crusade',
  'masons',
  'drill',
];
export const RARITIES: string[] = ['common', 'uncommon', 'rare', 'legendary'];
export const CARD_RARITY: Record<string, string> = {
  gold: 'common',
  troops: 'common',
  garrison: 'common',
  ally: 'common',
  plague: 'common',
  tithe: 'uncommon',
  merc: 'uncommon',
  boost: 'uncommon',
  harvest: 'uncommon',
  fortify: 'uncommon',
  masons: 'uncommon',
  guild: 'uncommon',
  crusade: 'uncommon',
  pilgrim: 'rare',
  land: 'rare',
  drill: 'rare',
  truce: 'rare',
  charter: 'legendary',
  guard: 'legendary',
};
export const CARD_SORT: Record<string, string> = {
  boost: 'tactic',
  land: 'tactic',
  garrison: 'tactic',
  gold: 'tactic',
  ally: 'tactic',
  troops: 'tactic',
  plague: 'tactic',
  truce: 'tactic',
  pilgrim: 'timed',
  merc: 'timed',
  harvest: 'timed',
  fortify: 'timed',
  crusade: 'timed',
  charter: 'edict',
  guild: 'edict',
  guard: 'edict',
  tithe: 'edict',
  masons: 'edict',
  drill: 'edict',
};
export const CARD_NAMES: Record<string, string> = {
  land: 'Land',
  garrison: 'Garrison',
  gold: 'Treasury',
  boost: 'Better troops',
  ally: 'Alliance',
  troops: 'Troops',
  charter: 'Royal charter',
  guild: 'Armourers’ guild',
  guard: 'Royal bodyguard',
  pilgrim: 'Pilgrim road',
  merc: 'Mercenary company',
  tithe: 'Church tithes',
  plague: 'Poisoned wells',
  truce: 'Papal truce',
  harvest: 'Bountiful harvest',
  fortify: 'Hold the walls',
  crusade: 'Holy war',
  masons: 'Master masons',
  drill: 'Drill sergeants',
};
// How many turns each timed card works for, once played.
export function cardTurns(t: string) {
  return (
    (<Record<string, number>>{
      pilgrim: CFG.cardPilgrimTurns,
      merc: CFG.cardMercTurns,
      harvest: CFG.cardHarvestTurns,
      fortify: CFG.cardFortifyTurns,
      crusade: CFG.cardCrusadeTurns,
    })[t] || 0
  );
}
export function sortOf(c: Card) {
  return CARD_SORT[c.type] || 'tactic';
}
// Card levels: a card taken while the same card is held merges into it, one level up, without a new place in the hand.
// Land, alliances, truces and the bodyguard never merge.
export const NO_MERGE: Record<string, number> = { land: 1, ally: 1, truce: 1, guard: 1 };
export function cardLv(c: Card) {
  return c.lv || 1;
}
// The held card that c would merge into, as an index into F.held, or null.
export function mergeTarget(G: GameState, f: FactionId, c: Card) {
  if (NO_MERGE[c.type]) return null;
  const hs = G.factions[f].held || [];
  for (let i = 0; i < hs.length; i++)
    if (hs[i].type === c.type && (hs[i].k || null) === (c.k || null) && cardLv(hs[i]) < CFG.cardLevelMax) return i;
  return null;
}
// Cards of gold and men grow with the realm: by income over CFG.cardScaleIncome, never below their base.
export function cardScale(G: GameState, f: FactionId) {
  return Math.max(1, income(G, f) / CFG.cardScaleIncome);
}
// The size of card c for f now: gold, men or gold a turn for cards of gold and men (by level and the realm's
// income; pilgrim roads and mercenaries keep the size they had when played), a share for the rest (by level).
export function cardSize(G: GameState, f: FactionId, c: Card) {
  const lv = cardLv(c),
    s = cardScale(G, f);
  if (c.type === 'gold') return Math.round(CFG.cardGold * s * lv);
  if (c.type === 'garrison') return Math.round(CFG.cardGarrison * s * lv);
  if (c.type === 'troops') return Math.round(CFG.cardTroopGold * s * lv);
  if (c.type === 'pilgrim') return c.amt != null ? c.amt : Math.round(CFG.cardPilgrim * s * lv);
  if (c.type === 'merc') return c.amt != null ? c.amt : Math.round(CFG.cardMerc * s * lv);
  if (c.type === 'tithe') return Math.round(CFG.cardTithe * s * lv);
  if (c.type === 'charter') return CFG.cardCharter * lv;
  if (c.type === 'boost') return CFG.cardBoost * lv;
  if (c.type === 'masons') return CFG.cardMasons * lv;
  if (c.type === 'drill') return CFG.cardDrill * lv;
  if (c.type === 'fortify') return CFG.cardFortify * lv;
  if (c.type === 'crusade') return CFG.cardCrusade * lv;
  if (c.type === 'harvest') return CFG.cardHarvest * lv;
  if (c.type === 'guild') return 1 - (1 - CFG.cardGuild) ** lv;
  if (c.type === 'guard') return 1 - (1 - CFG.cardGuard) ** lv;
  if (c.type === 'plague') return 1 - (1 - CFG.cardPlague) ** lv;
  return 0;
}
export function cardPct(x: number) {
  return `${Math.round(x * 100)}%`;
}
export function rarityOf(c: Card) {
  return CARD_RARITY[c.type] || 'common';
}
export function cardsOn(G: GameState, f: FactionId) {
  const F = G.factions[f];
  return !!(G.cards && F && F.alive && (F.isPlayer || G.cards.all));
}
// Whether f chooses its own cards: the player does; the computer courts choose at once.
export function choosesCards(G: GameState, f: FactionId) {
  return f === G.player && G.factions[f].isPlayer;
}
// Every card f could be given now, by type. The land card names one rebel province on f's border.
export function cardPool(G: GameState, f: FactionId, start: boolean) {
  const F = G.factions[f],
    pool: Record<string, Card[]> = {};
  if (start) {
    const land: ProvIndex[] = [];
    G.provinces.forEach((p) => {
      if (p.owner === REBELS && p.adj.some((j) => G.provinces[j].owner === f)) land.push(p.i);
    });
    if (land.length) pool.land = [{ type: 'land', p: land[Math.floor(G.rand() * land.length)] } as Card];
  }
  pool.garrison = [{ type: 'garrison' } as Card];
  pool.gold = [{ type: 'gold' } as Card];
  pool.boost = KINDS.filter((k) => canRaise(F, k)).map((k) => ({ type: 'boost', k: k }) as Card);
  const full = allies(G, f).length >= CFG.maxAllies;
  pool.ally = full
    ? []
    : G.order
        .filter(
          (o) =>
            o !== f &&
            G.factions[o].alive &&
            !(G.factions[o].isPlayer && !G.factions[f].isPlayer) &&
            !allied(G, f, o) &&
            !atWar(G, f, o) &&
            allies(G, o).length < CFG.maxAllies,
        )
        .map((o) => ({ type: 'ally', f: o }) as Card);
  pool.troops = KINDS.filter((k) => canRaise(F, k)).map((k) => ({ type: 'troops', k: k }) as Card);
  pool.charter = [{ type: 'charter' } as Card];
  const cheapHeld: Record<Kind, number> = {};
  (F.held || []).forEach((h) => {
    if (h.type === 'guild' && cardLv(h) >= CFG.cardLevelMax) cheapHeld[h.k] = 1;
  });
  pool.guild = KINDS.filter((k) => k !== 'peas' && canRaise(F, k) && !cheapHeld[k]).map((k) => ({ type: 'guild', k: k }) as Card);
  ['guard', 'pilgrim', 'merc', 'tithe', 'plague', 'truce', 'harvest', 'fortify', 'crusade', 'masons', 'drill'].forEach((t) => {
    pool[t] = [{ type: t } as Card];
  });
  if (CFG.guardFull && (F.held || []).some((h) => h.type === 'guard')) pool.guard = []; // one bodyguard is all a leader needs
  const permCap = CFG.cardBoost * CFG.cardLevelMax - 1e-9;
  pool.boost = pool.boost.filter((c) => !(((F.perm as Record<string, number> | undefined) || {})[c.k] >= permCap));
  return pool;
}
// n cards of different types: each draws a rarity by CFG.cardOdds (among the rarities with a card left),
// then a type of that rarity, then the card within the type.
export function drawCards(G: GameState, f: FactionId, n: number, start: boolean) {
  const pool = cardPool(G, f, start),
    out: Card[] = [],
    used: Record<string, boolean> = {};
  for (let i = 0; i < n; i++) {
    const tiers: Record<string, string[]> = {};
    let sum = 0;
    CARD_TYPES.forEach((t) => {
      if (pool[t] && pool[t].length && !used[t]) (tiers[CARD_RARITY[t]] = tiers[CARD_RARITY[t]] || []).push(t);
    });
    const have = RARITIES.filter((r) => tiers[r]);
    if (!have.length) break;
    have.forEach((r) => {
      sum += CFG.cardOdds[r];
    });
    let x = G.rand() * sum,
      r = have[have.length - 1];
    for (let j = 0; j < have.length; j++) {
      x -= CFG.cardOdds[have[j]];
      if (x < 0) {
        r = have[j];
        break;
      }
    }
    const t = tiers[r][Math.floor(G.rand() * tiers[r].length)],
      list = pool[t];
    used[t] = true;
    out.push(list[Math.floor(G.rand() * list.length)]);
  }
  return out;
}
// The edicts held and the timed cards still running, written into the fields the rest of the rules read:
// F.boost (per kind, plus _att and _def for the whole army), F.cheap, F.guard and F.charter.
export function recalcCards(G: GameState, f: FactionId) {
  const F = G.factions[f],
    bo: Record<string, number> = {},
    cheap: Record<Kind, number> = {};
  let guard = 0,
    charter = 0;
  function add(k: string, x: number) {
    bo[k] = (bo[k] || 0) + x;
  }
  (F.held || []).forEach((h) => {
    if (h.type === 'boost' && CARD_SORT.boost === 'edict') add(h.k, cardSize(G, f, h));
    else if (h.type === 'guild') cheap[h.k] = 1 - (1 - (cheap[h.k] || 0)) * (1 - cardSize(G, f, h));
    else if (h.type === 'guard') guard += cardLv(h);
    else if (h.type === 'charter') charter += cardSize(G, f, h);
    else if (h.type === 'masons') add('_def', cardSize(G, f, h));
    else if (h.type === 'drill') add('_att', cardSize(G, f, h));
  });
  (F.hand || []).forEach((h) => {
    if (!(h.left > 0)) return;
    if (h.type === 'crusade') add('_att', cardSize(G, f, h));
    else if (h.type === 'fortify') add('_def', cardSize(G, f, h));
  });
  if (F.perm) for (const pk in F.perm) add(pk, F.perm[pk]); // better troops, played: for good
  F.boost = bo;
  F.cheap = cheap;
  F.guard = guard;
  F.charter = charter;
}
// The timed cards' and the edicts' effects at the start of each turn: gold, men, and the countdown.
export function lastingCards(G: GameState, f: FactionId) {
  const F = G.factions[f];
  (F.held || []).forEach((h) => {
    if (h.type === 'tithe') F.gold += cardSize(G, f, h);
  });
  (F.hand || []).forEach((h) => {
    if (!(h.left > 0)) return;
    if (h.type === 'pilgrim') F.gold += cardSize(G, f, h);
    else if (h.type === 'merc') {
      const m = musterAt(G, f);
      if (m) merge(m, mercCard(G, f, cardSize(G, f, h)), F.tech);
    } else if (h.type === 'harvest') F.gold += Math.round(income(G, f) * cardSize(G, f, h));
    h.left--;
  });
  recalcCards(G, f);
}
export function mercCard(G: GameState, f: FactionId, n: number) {
  return mixArmy(presetMix(G, f, 'balanced'), n == null ? CFG.cardMerc : n);
}
// Whether a played card still works: timed cards do, while their turns last; an alliance while it holds.
// An edict in hand always works.
export function cardActive(G: GameState, f: FactionId, h: Card) {
  if (CARD_SORT[h.type] === 'timed') return h.left > 0;
  if (h.type === 'boost' && h.played != null) return true;
  if (h.type === 'ally') return G.factions[h.f].alive && allied(G, f, h.f);
  return CARD_SORT[h.type] === 'edict';
}
// Where new men join: the leader's province, else the strongest one.
export function musterAt(G: GameState, f: FactionId) {
  const i = leaderAt(G, f);
  if (i != null) return G.provinces[i];
  let best: Province | null = null;
  owned(G, f).forEach((p) => {
    if (!best || p.men > best.men) best = p;
  });
  return best;
}
export function troopsCard(G: GameState, f: FactionId, k: Kind, c?: Card) {
  const F = G.factions[f];
  const u: Army = {};
  u[k] = Math.max(1, Math.floor(cardSize(G, f, c || ({ type: 'troops' } as Card)) / unitCost(F, k)));
  return u;
}
export function garrisonCard(G: GameState, f: FactionId, c?: Card) {
  return mixArmy(presetMix(G, f, 'balanced'), cardSize(G, f, c || ({ type: 'garrison' } as Card)));
}
// The plague's target: the biggest garrison of a court at war with f on f's border.
export function plagueTarget(G: GameState, f: FactionId): Province | null {
  let best: Province | null = null;
  G.provinces.forEach((p) => {
    if (p.owner === REBELS || p.owner === f || !atWar(G, f, p.owner) || !(p.men > 0)) return;
    if (!p.adj.some((j) => G.provinces[j].owner === f)) return;
    if (!best || p.men > best.men) best = p;
  });
  return best;
}
// The papal truce's target: the strongest court at war with f (never the player, for a computer court).
export function truceTarget(G: GameState, f: FactionId): FactionId | null {
  let best: FactionId | null = null,
    bs = 0;
  G.order.forEach((o) => {
    if (o === f || !G.factions[o].alive || !atWar(G, f, o)) return;
    const s = factionStrength(G, o);
    if (best == null || s > bs) {
      best = o;
      bs = s;
    }
  });
  return best;
}
// Why card c cannot be played by f now, or '' when it can.
export function cannotPlay(G: GameState, f: FactionId, c: Card) {
  if (sortOf(c) === 'edict') return 'Works while held';
  if (c.type === 'land' && G.provinces[c.p].owner !== REBELS) return `${G.provinces[c.p].name} is no longer held by rebels`;
  if ((c.type === 'garrison' || c.type === 'troops' || c.type === 'merc') && !musterAt(G, f)) return 'Nowhere for the men to gather';
  if (c.type === 'ally') {
    if (!G.factions[c.f].alive) return `${fname(G, c.f)} are gone`;
    if (atWar(G, f, c.f)) return `You are at war with ${fname(G, c.f).replace(/^The /, 'the ')}`;
    if (allied(G, f, c.f)) return 'Already allied';
    if (allies(G, f).length >= CFG.maxAllies || allies(G, c.f).length >= CFG.maxAllies) return 'No room for another alliance';
  }
  if (c.type === 'plague' && !plagueTarget(G, f)) return 'No enemy at war with you on your border';
  if (
    c.type === 'boost' &&
    (((G.factions[f].perm as Record<string, number> | undefined) || {})[c.k] || 0) >= CFG.cardBoost * CFG.cardLevelMax - 1e-9
  )
    return `${UNITS[c.k].name} already fight as hard as cards can make them`;
  if (c.type === 'truce' && truceTarget(G, f) == null) return 'You are at war with nobody';
  return '';
}
// A card in words.
export function cardText(G: GameState, f: FactionId, c: Card) {
  if (c.type === 'land') return `Take ${G.provinces[c.p].name} from the rebels, with your troops spread across all your provinces`;
  if (c.type === 'garrison') return `A garrison of ${describe(garrisonCard(G, f, c))}`;
  if (c.type === 'gold') return `${cardSize(G, f, c)} gold`;
  if (c.type === 'boost') return `${UNITS[c.k].name} fight ${cardPct(cardSize(G, f, c))} harder for the rest of the game`;
  if (c.type === 'ally') return `An alliance with ${fname(G, c.f).replace(/^The /, 'the ')}`;
  if (c.type === 'troops') return `${describe(troopsCard(G, f, c.k, c))}, ${cardSize(G, f, c)} gold’s worth`;
  if (c.type === 'charter') return `Another ${cardSize(G, f, c)} of land free of tax while held`;
  if (c.type === 'guild') return `${UNITS[c.k].name} cost ${cardPct(cardSize(G, f, c))} less to raise while held`;
  if (c.type === 'guard')
    return CFG.guardFull
      ? 'While held, your leader always gets away from a defeat if he has a province to ride to'
      : `While held, your leader gets away from ${cardPct(cardSize(G, f, c))} of the defeats he would fall in`;
  if (c.type === 'pilgrim') return `${cardSize(G, f, c)} gold a turn for ${CFG.cardPilgrimTurns} turns`;
  if (c.type === 'merc') return `${describe(mercCard(G, f, cardSize(G, f, c)))} join your leader each turn for ${CFG.cardMercTurns} turns`;
  if (c.type === 'tithe') return `${cardSize(G, f, c)} gold a turn while held`;
  if (c.type === 'plague') {
    const t = plagueTarget(G, f);
    return `The biggest enemy garrison on your border loses ${cardPct(cardSize(G, f, c))} of its men${t ? ` (now ${t.name})` : ''}`;
  }
  if (c.type === 'truce') {
    const o = truceTarget(G, f);
    return `Peace with the strongest court you are at war with${o != null ? ` (now ${fname(G, o).replace(/^The /, 'the ')})` : ''}`;
  }
  if (c.type === 'harvest') return `${cardPct(cardSize(G, f, c))} more income for ${CFG.cardHarvestTurns} turns`;
  if (c.type === 'fortify') return `Every garrison defends ${cardPct(cardSize(G, f, c))} harder for ${CFG.cardFortifyTurns} turns`;
  if (c.type === 'crusade') return `Every army attacks ${cardPct(cardSize(G, f, c))} harder for ${CFG.cardCrusadeTurns} turns`;
  if (c.type === 'masons') return `Every garrison defends ${cardPct(cardSize(G, f, c))} harder while held`;
  if (c.type === 'drill') return `Every army attacks ${cardPct(cardSize(G, f, c))} harder while held`;
  return '';
}
// The effect of a tactic or timed card played by f. Returns what it did in words, or '' if it could not be played.
export function cardEffect(G: GameState, f: FactionId, c: Card) {
  let F = G.factions[f],
    text = '',
    at = null,
    other = null;
  if (cannotPlay(G, f, c)) return null;
  if (c.type === 'land') {
    const t = G.provinces[c.p];
    t.owner = f;
    t.u = {};
    t.q = F.tech;
    t.fresh = {};
    syncMen(t);
    // Every man but the leader is shared out evenly across the realm, the new province included.
    let mine = owned(G, f),
      pool = {},
      qm = 0,
      n = 0;
    mine.forEach((p) => {
      const lead = p.u.lead;
      delete p.u.lead;
      qm += p.q * total(p.u);
      n += total(p.u);
      addArmy(pool, p.u);
      p.u = lead ? { lead: 1 } : {};
    });
    const q = n ? qm / n : F.tech,
      each = Math.floor(n / mine.length),
      extra = n - each * mine.length;
    mine
      .sort((a, b) => b.wealth - a.wealth)
      .forEach((p, k) => {
        const part = drawArmy(pool, each + (k < extra ? 1 : 0));
        subArmy(pool, part);
        addArmy(p.u, part);
        p.q = q;
        syncMen(p);
      });
    text = `took ${t.name} from the rebels`;
    at = t.i;
  } else if (c.type === 'garrison' || c.type === 'troops') {
    const u = c.type === 'garrison' ? garrisonCard(G, f, c) : troopsCard(G, f, c.k, c),
      m = musterAt(G, f)!; // a court playing a card holds land
    merge(m, u, F.tech);
    text = `gained ${describe(u)} at ${m.name}`;
    at = m.i;
  } else if (c.type === 'gold') {
    const gg = cardSize(G, f, c);
    F.gold += gg;
    text = `gained ${gg} gold`;
  } else if (c.type === 'ally') {
    if (!formAlliance(G, f, c.f)) return null;
    text = `won an alliance with ${fname(G, c.f).replace(/^The /, 'the ')}`;
  } else if (c.type === 'plague') {
    const pt = plagueTarget(G, f)!; // only playable with a target (see cannotPlay)
    let lost = 0;
    const share = cardSize(G, f, c);
    for (const k in pt.u)
      if (k !== 'lead' && pt.u[k] > 0) {
        const d = Math.round(pt.u[k] * share);
        pt.u[k] -= d;
        lost += d;
        if (!pt.u[k]) delete pt.u[k];
      }
    syncMen(pt);
    text = `poisoned the wells of ${pt.name}: ${lost}${lost === 1 ? ' man' : ' men'} of ${fname(G, pt.owner).replace(/^The /, 'the ')} died`;
    at = pt.i;
  } else if (c.type === 'truce') {
    const o = truceTarget(G, f)!; // only playable at war (see cannotPlay)
    if (!makePeace(G, f, o)) return null;
    other = o;
    text = `won a papal truce: peace with ${fname(G, o).replace(/^The /, 'the ')}`;
  } else if (c.type === 'boost') {
    F.perm = F.perm || {};
    F.perm[c.k] = Math.min(CFG.cardBoost * CFG.cardLevelMax, (F.perm[c.k] || 0) + cardSize(G, f, c));
    text = `made their ${UNITS[c.k].name.toLowerCase()} fight ${cardPct(F.perm[c.k])} harder for good`;
  } else if (c.type === 'pilgrim') {
    c.amt = cardSize(G, f, c);
    text = `opened a pilgrim road: ${c.amt} gold a turn for ${CFG.cardPilgrimTurns} turns`;
  } else if (c.type === 'merc') {
    c.amt = cardSize(G, f, c);
    text = `hired a mercenary company: ${describe(mercCard(G, f, c.amt))} a turn for ${CFG.cardMercTurns} turns`;
  } else if (c.type === 'harvest')
    text = `brought in a bountiful harvest: ${cardPct(cardSize(G, f, c))} more income for ${CFG.cardHarvestTurns} turns`;
  else if (c.type === 'fortify')
    text = `manned the walls: every garrison defends ${cardPct(cardSize(G, f, c))} harder for ${CFG.cardFortifyTurns} turns`;
  else if (c.type === 'crusade')
    text = `proclaimed a holy war: every army attacks ${cardPct(cardSize(G, f, c))} harder for ${CFG.cardCrusadeTurns} turns`;
  return { text: text, at: at, other: other };
}
export function edictText(G: GameState, f: FactionId, c: Card) {
  if (c.type === 'boost') return `made their ${UNITS[c.k].name.toLowerCase()} fight ${cardPct(cardSize(G, f, c))} harder`;
  if (c.type === 'charter') return `won a royal charter: the first ${taxFreeOf(G, f)} of their land is free of tax`;
  if (c.type === 'guild')
    return `founded an armourers’ guild: their ${UNITS[c.k].name.toLowerCase()} cost ${cardPct(cardSize(G, f, c))} less`;
  if (c.type === 'guard') return 'raised a royal bodyguard';
  if (c.type === 'tithe') return `levied church tithes: ${cardSize(G, f, c)} gold a turn`;
  if (c.type === 'masons') return `hired master masons: every garrison defends ${cardPct(cardSize(G, f, c))} harder`;
  if (c.type === 'drill') return `hired drill sergeants: every army attacks ${cardPct(cardSize(G, f, c))} harder`;
  return '';
}
export function heldCard(G: GameState, c: Card, where: ProvIndex | null) {
  const h = { type: c.type, turn: G.turn, rarity: rarityOf(c), id: (G.cardSeq = (G.cardSeq || 0) + 1) } as Card;
  if (c.k) h.k = c.k;
  if (c.f) h.f = c.f;
  if (c.p != null) h.p = c.p;
  if (where != null) h.won = G.provinces[where].name;
  return h;
}
export function wonPrefix(G: GameState, f: FactionId, where: ProvIndex | null) {
  const F = G.factions[f];
  return where != null
    ? `${F.leader || 'The king'}’s victory at ${G.provinces[where].name} brought ${fname(G, f).replace(/^The /, 'the ')} a card: `
    : '';
}
// Card c joins f's hand. drop: the index of a held card to throw away first, when the hand is full.
// Returns false when the hand is full and nothing was dropped.
export function takeCard(G: GameState, f: FactionId, c: Card, where: ProvIndex | null, drop?: number | null) {
  const F = G.factions[f];
  F.held = F.held || [];
  const mi = mergeTarget(G, f, c);
  if (mi != null) {
    const mh = F.held[mi];
    mh.lv = cardLv(mh) + 1;
    F.cards = (F.cards || 0) + 1;
    if (where != null) mh.won = G.provinces[where].name;
    recalcCards(G, f);
    if (sortOf(mh) === 'edict') mh.text = edictText(G, f, mh);
    log(
      G,
      'card',
      `${(wonPrefix(G, f, where) || `${fname(G, f)} drew a card: `) + CARD_NAMES[c.type].toLowerCase()}, merged into the one they hold, now level ${mh.lv}.`,
      [f],
      where,
    );
    return true;
  }
  if (F.held.length >= CFG.handMax) {
    if (drop == null || !F.held![drop]) return false;
    discardCard(G, f, drop, true);
  }
  const h = heldCard(G, c, where);
  F.held.push(h);
  F.cards = (F.cards || 0) + 1;
  if (sortOf(c) === 'edict') {
    recalcCards(G, f);
    h.text = edictText(G, f, c);
    log(G, 'card', `${(wonPrefix(G, f, where) ? `${wonPrefix(G, f, where)}they ` : `${fname(G, f)} `) + h.text}.`, [f], where);
  } else
    log(
      G,
      'card',
      `${(wonPrefix(G, f, where) || `${fname(G, f)} drew a card: `) + CARD_NAMES[c.type].toLowerCase()}, held to play.`,
      [f],
      where,
    );
  return true;
}
// f plays the card at index i of its hand. Returns false when it cannot be played now.
export function playCard(G: GameState, f: FactionId, i: number) {
  const F = G.factions[f],
    c = (F.held || [])[i];
  if (!c || sortOf(c) === 'edict') return false;
  const r = cardEffect(G, f, c);
  if (!r) return false;
  F.held!.splice(i, 1);
  c.text = r.text;
  c.played = G.turn;
  if (sortOf(c) === 'timed') c.left = cardTurns(c.type);
  (F.hand = F.hand || []).push(c);
  recalcCards(G, f);
  log(
    G,
    'card',
    `${fname(G, f)} played a card: they ${r.text}.`,
    c.type === 'ally' ? [f, c.f] : r.other != null ? [f, r.other] : [f],
    r.at,
  );
  return true;
}
// f throws away the card at index i of its hand (an edict stops working).
export function discardCard(G: GameState, f: FactionId, i: number, quiet?: boolean) {
  const F = G.factions[f],
    c = (F.held || [])[i];
  if (!c) return false;
  F.held!.splice(i, 1);
  recalcCards(G, f);
  if (!quiet || sortOf(c) === 'edict') log(G, 'card', `${fname(G, f)} gave up a card: ${CARD_NAMES[c.type].toLowerCase()}.`, [f]);
  return true;
}
// The player's choices, one at a time: G.offer is the choice now (the cards), G.offerWhere the battle that
// earned it (null at the start), G.offerQueue the choices still to come.
export function queueOffer(G: GameState, cards: Card[], where: ProvIndex | null) {
  if (!cards.length) return;
  if (G.offer) (G.offerQueue = G.offerQueue || []).push({ cards: cards, where: where });
  else {
    G.offer = cards;
    G.offerWhere = where;
  }
}
export function nextOffer(G: GameState) {
  const q = G.offerQueue || [],
    n = q.shift();
  G.offer = n ? n.cards : null;
  G.offerWhere = n ? n.where : null;
}
// The start: the player is offered cards to pick from; a computer court picks at once.
export function startCards(G: GameState) {
  G.order.forEach((f) => {
    if (!cardsOn(G, f)) return;
    const offer = drawCards(G, f, CFG.cardOffer, true);
    if (choosesCards(G, f)) queueOffer(G, offer, null);
    else aiTakeCard(G, f, offer, null);
  });
}
// The player picks card k of the choice now. drop: a held card to throw away when the hand is full.
// Returns 'full' when the hand is full and nothing was dropped.
export function pickCard(G: GameState, k: number, drop?: number | null) {
  if (!G.offer || !G.offer[k]) return false;
  const F = G.factions[G.player!];
  if ((F.held || []).length >= CFG.handMax && mergeTarget(G, G.player!, G.offer[k]) == null && (drop == null || !F.held![drop]))
    return 'full';
  const c = G.offer[k],
    where = G.offerWhere as ProvIndex | null;
  nextOffer(G);
  return takeCard(G, G.player!, c, where, drop);
}
// The player turns the choice down for a little gold.
export function skipOffer(G: GameState) {
  if (!G.offer) return false;
  const F = G.factions[G.player!];
  F.gold += CFG.cardSkipGold;
  log(G, 'card', `${fname(G, G.player!)} turned down a card for ${CFG.cardSkipGold} gold.`, [G.player!]);
  nextOffer(G);
  return true;
}
// A leader's victory over another court: a choice of cards at the end of the battles.
export function cardEarned(G: GameState, f: FactionId, foe: FactionId, where: ProvIndex | null) {
  if ((foe === REBELS && !CFG.cardRebels) || !cardsOn(G, f)) return;
  G.cardDue.push({ f: f, foe: foe, where: where });
}
export function dealEarned(G: GameState) {
  const due = G.cardDue || [];
  G.cardDue = [];
  due.forEach((d) => {
    if (!cardsOn(G, d.f)) return;
    const offer = drawCards(G, d.f, CFG.cardOffer, false);
    if (choosesCards(G, d.f)) queueOffer(G, offer, d.where);
    else aiTakeCard(G, d.f, offer, d.where);
  });
}
// A card's rough worth in gold, for the computer's choice (see old-ai/stages.js cardvalue).
export const CARD_WORTH: Record<string, number> = {
  charter: 150,
  guild: 110,
  guard: 90,
  pilgrim: 160,
  merc: 90,
  tithe: 70,
  masons: 90,
  drill: 110,
  crusade: 75,
  fortify: 55,
  harvest: 60,
  plague: 35,
  truce: 45,
};
export function cardWorth(G: GameState, f: FactionId, c: Card) {
  const F = G.factions[f];
  if (c.type === 'land') return 25 + G.provinces[c.p].wealth * 8;
  const wu = !aiv(G, f, 'edictTurn'),
    wm = aiv(G, f, 'worth') || aiv(G, f, 'worthMen');
  if (c.type === 'garrison') return armyCost(F, garrisonCard(G, f, c)) * (wm ? CFG.aiMenWorth : 1);
  if (c.type === 'troops') return cardSize(G, f, c) * (wm ? CFG.aiMenWorth : 1);
  if (c.type === 'gold') return cardSize(G, f, c);
  // With the worth upgrade, gold a turn and tax relief are valued over aiEdictTurns turns.
  if (wu && c.type === 'tithe') return cardSize(G, f, c) * CFG.aiEdictTurns;
  if (wu && c.type === 'charter') {
    const fr = taxFreeOf(G, f),
      tb = taxBase(G, f),
      rt = taxRate(G),
      n0 = size(G, f);
    return Math.max(20, grossIncome(G, f) * (keepShare(tb, n0, rt, fr + cardSize(G, f, c)) - keepShare(tb, n0, rt, fr)) * CFG.aiEdictTurns);
  }
  if (c.type === 'boost') {
    let n = 0;
    G.provinces.forEach((p) => {
      if (p.owner === f) n += p.u[c.k] || 0;
    });
    return 20 + n * unitCost(F, c.k) * cardSize(G, f, c) * 1.5;
  }
  if (c.type === 'ally') return borders(G, f, c.f) ? 45 : 30;
  if (c.type === 'truce') return truceWorth(G, f);
  if (aiv(G, f, 'cardv2')) {
    if (c.type === 'drill' || c.type === 'masons') return 20 + armyWorth(G, f) * cardSize(G, f, c) * 1.5;
    if (c.type === 'crusade') return enemies(G, f).some((e) => borders(G, f, e)) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.6 : 25;
    if (c.type === 'fortify') return aiWants(G, f, c) ? 20 + armyWorth(G, f) * cardSize(G, f, c) * 0.5 : 20;
    if (c.type === 'guard') return 60 + 15 * Math.min(size(G, f), 14) * cardLv(c);
  }
  if (CARD_WORTH[c.type])
    return CARD_WORTH[c.type] * cardLv(c) * (c.type === 'pilgrim' || c.type === 'merc' || c.type === 'tithe' ? cardScale(G, f) : 1);
  return 0;
}
export function armyWorth(G: GameState, f: FactionId) {
  let F = G.factions[f],
    v = 0;
  G.provinces.forEach((p) => {
    if (p.owner === f) {
      const u = copyArmy(p.u);
      delete u.lead;
      v += armyCost(F, u);
    }
  });
  return v;
}
// A papal truce for the computer: worth little in an easy war, a great deal when the strongest foe is taking its land.
export function truceWorth(G: GameState, f: FactionId) {
  const o = truceTarget(G, f),
    F = G.factions[f];
  if (o == null) return CARD_WORTH.truce; // at peace: kept for a war to come
  const r = factionStrength(G, o) / (factionStrength(G, f) + 1),
    lost = (F.lastLoss[o] || -99) > G.turn - 6;
  return Math.round(30 + 150 * clamp(r - 0.6, 0, 1.4) + (lost ? 80 : 0));
}
// Whether the computer wants its truce now: its strongest foe is taking its land, or it is outmatched on two fronts.
export function truceWanted(G: GameState, f: FactionId) {
  const o = truceTarget(G, f),
    F = G.factions[f];
  if (o == null) return false;
  const r = factionStrength(G, o) / (factionStrength(G, f) + 1),
    lost = (F.lastLoss[o] || -99) > G.turn - 4;
  const fronts = enemies(G, f).filter((e) => borders(G, f, e)).length;
  return (lost && (r > 0.7 || fronts >= 2)) || (r > 1.3 && fronts >= 2);
}
// The computer's choice from a set of cards: the most valuable it can use, played at once unless it is an edict,
// which it keeps while it has room, or in place of a weaker edict. With nothing worth taking, the gold.
export function aiPickCard(G: GameState, f: FactionId, offer: Card[]): Card | null {
  let best: Card | null = null;
  const room = (G.factions[f].held || []).length < CFG.handMax;
  offer.forEach((c) => {
    if (sortOf(c) !== 'edict' && cannotPlay(G, f, c) && !(c.type === 'truce' && room)) return;
    if (!best || cardWorth(G, f, c) > cardWorth(G, f, best)) best = c;
  });
  return best;
}
export function aiTakeCard(G: GameState, f: FactionId, offer: Card[], where: ProvIndex | null) {
  const F = G.factions[f],
    left = offer.slice();
  if (aiv(G, f, 'nocards')) {
    F.gold += CFG.cardSkipGold;
    return;
  } // a test court that turns every card down
  F.held = F.held || [];
  while (left.length) {
    const c = aiPickCard(G, f, left);
    if (!c) break;
    left.splice(left.indexOf(c), 1);
    if (sortOf(c) === 'edict') {
      let drop: number | null = null;
      if (mergeTarget(G, f, c) == null && F.held.length >= CFG.handMax) {
        let w = Infinity;
        F.held.forEach((h, i) => {
          const x = cardWorth(G, f, h);
          if (x < w) {
            w = x;
            drop = i;
          }
        });
        if (w >= cardWorth(G, f, c)) continue;
        if (sortOf(F.held[drop!]) !== 'edict' && !cannotPlay(G, f, F.held[drop!]) && playCard(G, f, drop!)) drop = null; // a held card is played, not thrown away
      }
      takeCard(G, f, c, where, drop);
      return;
    }
    // Tactics and timed cards: the computer plays them at once, without holding them; with the hold upgrade,
    // a card for battle waits in the hand until there is fighting.
    if (aiv(G, f, 'hold') && HOLD_FOR_WAR[c.type] && !aiWants(G, f, c) && F.held.length < CFG.handMax) {
      takeCard(G, f, c, where, null);
      return;
    }
    if (c.type === 'truce' && !truceWanted(G, f) && F.held.length < CFG.handMax) {
      takeCard(G, f, c, where, null);
      return;
    }
    const h = heldCard(G, c, where),
      r = cardEffect(G, f, h);
    if (!r) continue;
    h.text = r.text;
    h.played = G.turn;
    if (sortOf(c) === 'timed') h.left = cardTurns(c.type);
    (F.hand = F.hand || []).push(h);
    F.cards = (F.cards || 0) + 1;
    recalcCards(G, f);
    log(
      G,
      'card',
      `${(wonPrefix(G, f, where) ? `${wonPrefix(G, f, where)}they ` : `${fname(G, f)} `) + r.text}.`,
      c.type === 'ally' ? [f, c.f] : r.other != null ? [f, r.other] : [f],
      r.at != null ? r.at : where,
    );
    return;
  }
  F.gold += CFG.cardSkipGold;
}
// Cards the computer may hold for a war: whether it wants to play c now.
export const HOLD_FOR_WAR: Record<string, number> = { crusade: 1, fortify: 1 };
export function aiWants(G: GameState, f: FactionId, c: Card) {
  if (c.type === 'crusade')
    return (
      G.orders.filter((o) => o.f === f && G.provinces[o.to].owner !== f && hostile(G, f, G.provinces[o.to].owner)).length >=
      CFG.aiCrusadeAttacks
    );
  if (c.type === 'truce') return truceWanted(G, f);
  if (c.type === 'fortify')
    return enemies(G, f).some((e) => borders(G, f, e) && factionStrength(G, e) >= CFG.aiFortifyRatio * factionStrength(G, f));
  return true;
}
// After its orders, the computer plays the held cards it now wants.
export function aiPlayHeld(G: GameState, f: FactionId) {
  const F = G.factions[f];
  for (let i = (F.held || []).length - 1; i >= 0; i--) {
    const c = F.held![i];
    if (sortOf(c) !== 'edict' && !cannotPlay(G, f, c) && aiWants(G, f, c)) playCard(G, f, i);
  }
}
// Saves from before the hand: lasting cards played then become edicts held now.
export function migrateCards(G: GameState) {
  G.order.forEach((f) => {
    const F = G.factions[f];
    if (F.held) return;
    F.held = (F.hand || []).filter((h) => CARD_SORT[h.type] === 'edict');
    F.hand = (F.hand || []).filter((h) => CARD_SORT[h.type] !== 'edict');
    F.held.forEach((h) => {
      h.id = G.cardSeq = (G.cardSeq || 0) + 1;
    });
    recalcCards(G, f);
  });
  if (G.offer && G.offerWhere === undefined) G.offerWhere = null;
  G.offerQueue = G.offerQueue || [];
}
