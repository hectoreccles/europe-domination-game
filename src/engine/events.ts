// Random events: plague, schism, raiders, famine and unrest.

import { mixArmy, REBEL_MIX, syncMen } from './army.ts';
import { fight, merge, takeLosses, wall } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { declareWar, makePeace } from './diplomacy.ts';
import { leaderAt } from './leaders.ts';
import {
  allied,
  attackStrength,
  atWar,
  boostOf,
  borders,
  changeRel,
  defendStrength,
  factionStrength,
  fname,
  log,
  owned,
  size,
} from './queries.ts';
import type { Events, EventWarning, FactionId, GameEvent, GameState, Mix, ProvIndex, Province } from './types.ts';
import { pairKey, shuffle } from './util.ts';

// Now and then something befalls Europe: the first event comes between turns eventFirst and eventFirst + eventGap,
// each later one eventMin to eventMax turns after the last. Every event is announced eventWarn turns ahead.
//   harvest  the harvest fails across northern or southern Europe: income there falls and garrisons dwindle.
//   unrest   every realm of unrestMin provinces or more loses far-flung provinces to rebels (one per unrestPer),
//            unless its leader stands there when the revolt comes.
// G.events: { next, warn: the event announced, last: the last type, active: the events still running }.
//   plague   breaks out in a port and spreads to every neighbouring province that holds troops; empty land stops it.
//   schism   the Catholic courts back rival popes, in Rome and Avignon, and some go to war over it, until the schism heals.
//   vikings  raiders land on the Atlantic and Baltic coasts, one province a turn; if they win, they hold it as rebels.
//   pirates  the same on the Mediterranean coasts.
export const EVENT_TYPES: string[] = ['harvest', 'unrest', 'plague', 'schism', 'vikings', 'pirates'];
export const EVENT_NAMES: Record<string, string> = {
  harvest: 'Failed harvest',
  unrest: 'General unrest',
  plague: 'Plague',
  schism: 'Papal schism',
  vikings: 'Viking raids',
  pirates: 'Pirate raids',
};
export const CATHOLIC: FactionId[] = ['english', 'french', 'hre', 'italians', 'spanish', 'danes', 'polish'];
export const COASTS: Record<string, string[]> = {
  vikings: [
    'scotland',
    'northumbria',
    'mercia',
    'wessex',
    'wales',
    'ireland',
    'norway',
    'sweden',
    'denmark',
    'normandy',
    'brittany',
    'anjou',
    'aquitaine',
    'flanders',
    'friesland',
    'saxony',
    'pomerania',
    'prussia',
    'lithuania',
    'livonia',
    'novgorod',
    'leon',
    'navarre',
    'portugal',
    'seville',
  ],
  pirates: [
    'toulouse',
    'provence',
    'genoa',
    'tuscany',
    'papal',
    'rome',
    'naples',
    'sicily',
    'sardinia',
    'corsica',
    'malta',
    'aragon',
    'valencia',
    'granada',
    'algeria',
    'tunisia',
    'cyrenaica',
    'egypt',
    'palestine',
    'tripoli',
    'antioch',
    'lesserarmenia',
    'anatolia',
    'rhodes',
    'crete',
    'cyprus',
    'greece',
    'constantinople',
    'nicaea',
    'venice',
    'croatia',
  ],
};
export const RAIDER_MIX: Record<string, Mix> = { vikings: { maa: 0.5, spear: 0.3, bow: 0.2 }, pirates: { maa: 0.3, bow: 0.4, spear: 0.3 } };
export const POPES: Record<string, string> = { rome: 'Rome', avignon: 'Avignon' };
export const REGION_NAMES: Record<string, string> = { north: 'northern Europe', south: 'southern Europe' };
export function randInt(G: GameState, a: number, b: number) {
  return a + Math.floor(G.rand() * (b - a + 1));
}
export function initEvents(G: GameState) {
  return { next: randInt(G, CFG.eventFirst, CFG.eventFirst + CFG.eventGap), warn: null, last: null, active: [] };
}
// A province's half of Europe, by latitude.
export function regionOf(p: Province) {
  return p.y < CFG.southLat ? 'south' : 'north';
}
// The province of f's that would break away in a general unrest: the one furthest by land and sea from its
// home (or its leader), never home itself nor where the leader stands. Null for a small realm.
export function unrestTarget(G: GameState, f: FactionId) {
  const lost = unrestLose(G, f);
  return lost.length ? lost[0]! : null;
}
// The provinces of f's that a general unrest takes: one for every unrestPer it holds (at least one), the furthest from
// its home first, never home itself nor where its leader stands when it is announced. Empty for a small realm.
export function unrestLose(G: GameState, f: FactionId) {
  const F = G.factions[f],
    mine = owned(G, f);
  if (!F.alive || mine.length < CFG.unrestMin) return [];
  let home = F.capital != null && G.provinces[F.capital].owner === f ? F.capital : leaderAt(G, f);
  if (home == null) home = mine[0]!.i;
  const dist: Record<ProvIndex, number> = {},
    q = [home];
  dist[home] = 0;
  while (q.length) {
    const i = q.shift()!;
    G.provinces[i].adj.forEach((j) => {
      if (dist[j] == null) {
        dist[j] = dist[i] + 1;
        q.push(j);
      }
    });
  }
  const n = Math.max(1, Math.floor(mine.length / ((CFG.unrestPer as number) || 1e9)));
  return mine
    .filter((p) => p.i !== home && !p.u.lead)
    .sort(
      (a, b) =>
        (dist[b.i] == null ? 99 : dist[b.i]!) - (dist[a.i] == null ? 99 : dist[a.i]!) || a.wealth - b.wealth,
    )
    .slice(0, n)
    .map((p) => p.i);
}
// Each turn: announce the next event when it is near, start it when it is due, and run the ones under way.
export function eventsTurn(G: GameState) {
  const E = G.events || (G.events = initEvents(G));
  if (E.warn && G.turn >= E.warn.at) {
    startEvent(G, E.warn);
    E.last = E.warn.type;
    E.warn = null;
    E.next = G.turn + randInt(G, CFG.eventMin, CFG.eventMax);
  } else if (!E.warn && G.turn >= E.next - CFG.eventWarn) {
    const types = EVENT_TYPES.filter((t) => t !== E.last);
    const ev: EventWarning = { type: types[Math.floor(G.rand() * types.length)], at: E.next };
    if (ev.type === 'harvest') ev.region = G.rand() < 0.5 ? 'north' : 'south';
    if (ev.type === 'unrest') {
      const lose: Record<FactionId, ProvIndex[]> = (ev.lose = {});
      G.order.forEach((f) => {
        const t = unrestLose(G, f);
        if (t.length) lose[f] = t;
      });
    }
    if (ev.type === 'plague') ev.p = plagueStart(G);
    if (ev.type === 'schism') ev.sides = schismSides(G);
    E.warn = ev;
    const n = ev.at - G.turn,
      when = n <= 1 ? 'next turn' : `in ${n} turns`;
    if (ev.type === 'harvest')
      log(G, 'event', `Rain and blight across ${REGION_NAMES[ev.region!]}: the harvest there will fail ${when}.`, [], null);
    else if (ev.type === 'unrest')
      log(
        G,
        'event',
        `Unrest stirs across Europe: ${when}, the far-flung provinces of every large realm will rise in revolt, one for every ${CFG.unrestPer} it holds.`,
        Object.keys(ev.lose || ev.targets || {}),
        null,
      );
    else if (ev.type === 'plague')
      log(
        G,
        'event',
        `Ships bring word of sickness: plague will break out in ${G.provinces[ev.p!].name} ${when}, and spread to every neighbouring province that holds troops.`,
        [],
        ev.p,
      );
    else if (ev.type === 'schism')
      log(
        G,
        'event',
        `The cardinals are split: ${when}, rival popes will sit in Rome and Avignon, and the Catholic courts will take sides.`,
        CATHOLIC.filter((f) => G.factions[f] && G.factions[f].alive),
        null,
      );
    else
      log(
        G,
        'event',
        `${ev.type === 'vikings' ? 'Longships are sighted off the Atlantic and Baltic coasts' : 'Corsair galleys gather in the Mediterranean'}: raids begin ${when}, one coastal province a turn for ${CFG.raidTurns} turns.`,
        [],
        null,
      );
  }
  runEvents(G);
  E.active = (E.active || []).filter((a) => a.end > G.turn);
}
export function startEvent(G: GameState, ev: EventWarning) {
  const E = G.events!;
  if (ev.type === 'harvest') {
    const who: Record<FactionId, number> = {};
    G.provinces.forEach((p) => {
      if (regionOf(p) === ev.region) {
        p.famine = CFG.harvestTurns;
        if (p.owner !== REBELS) who[p.owner] = 1;
      }
    });
    E.active.push({ type: 'harvest', region: ev.region, start: G.turn, end: G.turn + CFG.harvestTurns });
    log(
      G,
      'event',
      `The harvest has failed across ${REGION_NAMES[ev.region!]}. For ${CFG.harvestTurns} turns its provinces pay ${Math.round(CFG.harvestCut * 100)}% less and their garrisons dwindle.`,
      Object.keys(who),
      null,
    );
  } else if (ev.type === 'unrest') {
    const lost: FactionId[] = [];
    const LOSE: Record<FactionId, ProvIndex[]> = { ...(ev.lose || {}) };
    Object.keys(ev.targets || {}).forEach((f) => {
      if (!LOSE[f]) LOSE[f] = [ev.targets![f]!]; // saves from before v41
    });
    Object.keys(LOSE).forEach((f) => {
      LOSE[f]!.forEach((pi) => {
        const p = G.provinces[pi],
          F = G.factions[f];
        if (!F.alive || p.owner !== f || size(G, f) < 2) return;
        if (p.u.lead && !p.adj.some((j) => G.provinces[j].owner === f)) {
          log(
            G,
            'event',
            `${F.leader || 'The king'} stood in ${p.name} and kept it loyal to ${fname(G, f).replace(/^The /, 'the ')}.`,
            [f],
            p.i,
          );
          return;
        }
        breakAway(G, p);
        lost.push(f);
        log(G, 'event', `${p.name} rose in revolt against ${fname(G, f).replace(/^The /, 'the ')} and is held by rebels.`, [f], p.i);
      });
    });
    E.active.push({ type: 'unrest', start: G.turn, end: G.turn + 1 });
    if (!lost.length) log(G, 'event', 'The unrest passed: no realm lost a province.', [], null);
  } else if (ev.type === 'plague') {
    const id = (G.eventSeq = (G.eventSeq || 0) + 1),
      p0 = G.provinces[ev.p!];
    E.active.push({ type: 'plague', id: id, start: G.turn, end: G.turn + CFG.plagueSpread + CFG.plagueTurns });
    infect(G, p0, id);
    log(
      G,
      'event',
      `Plague has broken out in ${p0.name}. Each turn it kills ${Math.round(CFG.plagueToll * 100)}% of an infected garrison, for ${CFG.plagueTurns} turns, and spreads to neighbouring provinces that hold troops. Empty provinces stop it.`,
      p0.owner !== REBELS ? [p0.owner] : [],
      p0.i,
    );
  } else if (ev.type === 'schism') startSchism(G, ev);
  else if (ev.type === 'vikings' || ev.type === 'pirates') {
    E.active.push({ type: ev.type, start: G.turn, end: G.turn + CFG.raidTurns, left: CFG.raidTurns });
    raid(G, ev.type);
  }
}
// Where a plague begins: a port with troops, held by one of the courts if possible.
export function plagueStart(G: GameState) {
  const ports = COASTS.vikings
    .concat(COASTS.pirates)
    .map((id) => G.byId[id])
    .filter((p) => p && p.men > 0);
  const held = ports.filter((p) => p.owner !== REBELS);
  const list = held.length ? held : ports.length ? ports : G.provinces;
  return list[Math.floor(G.rand() * list.length)].i;
}
export function infect(_G: GameState, p: Province, id: number) {
  p.plague = CFG.plagueTurns;
  p.plagueId = id;
}
// Each turn of an outbreak: the sick spread it to neighbours with troops, then the toll is taken.
export function plagueTurn(G: GameState) {
  const act = ((G.events && G.events.active) || []).filter((a) => a.type === 'plague')[0];
  if (act && G.turn < act.start + CFG.plagueSpread) {
    const sick = G.provinces.filter((p) => (p.plague ?? 0) > 0),
      hit: Province[] = [];
    const room = CFG.plagueCap - G.provinces.filter((p) => p.plagueId === act.id).length; // an outbreak reaches plagueCap provinces at most
    sick.forEach((p) => {
      p.adj.forEach((j) => {
        const q = G.provinces[j];
        if ((q.plague ?? 0) > 0 || q.plagueId === act.id || !(q.men > 0) || (q.men === 1 && q.u.lead)) return;
        if (hit.length < room && G.rand() < CFG.plagueChance) {
          infect(G, q, act.id!);
          hit.push(q);
        }
      });
    });
    if (hit.length) {
      const who: Record<FactionId, number> = {};
      hit.forEach((q) => {
        if (q.owner !== REBELS) who[q.owner] = 1;
      });
      log(G, 'event2', `The plague spread to ${hit.map((q) => q.name).join(', ')}.`, Object.keys(who), hit[0].i);
    }
  }
  G.provinces.forEach((p) => {
    if (!((p.plague ?? 0) > 0)) return;
    for (const k in p.u) {
      if (k === 'lead' || !(p.u[k] > 0)) continue;
      const x = p.u[k] * CFG.plagueToll,
        d = Math.floor(x) + (G.rand() < x - Math.floor(x) ? 1 : 0);
      p.u[k] -= d;
      if (!p.u[k]) delete p.u[k];
    }
    syncMen(p);
    p.plague!--;
  });
}
// Which pope each Catholic court backs: the French Avignon and the Italians Rome; the others whichever of the
// two they like better, or by where they lie. The player chooses for themselves (chooseSide).
export function schismSides(G: GameState) {
  const sides: Record<FactionId, string> = {};
  CATHOLIC.forEach((f) => {
    const F = G.factions[f];
    if (!F || !F.alive) return;
    if (f === 'french') sides[f] = 'avignon';
    else if (f === 'italians') sides[f] = 'rome';
    else {
      const a = G.factions.french && G.factions.french.alive ? G.rel[f].french : null,
        r = G.factions.italians && G.factions.italians.alive ? G.rel[f].italians : null;
      if (a != null && r != null && a !== r) sides[f] = a > r ? 'avignon' : 'rome';
      else {
        let x = 0,
          n = 0;
        owned(G, f).forEach((p) => {
          x += p.x;
          n++;
        });
        sides[f] = n && x / n < 5 ? 'avignon' : 'rome';
      }
    }
  });
  return sides;
}
export function chooseSide(G: GameState, side: string) {
  const w = G.events && G.events.warn;
  if (!w || w.type !== 'schism' || !POPES[side] || !w.sides || w.sides[G.player!] == null) return false;
  w.sides[G.player!] = side;
  w.chosen = true;
  return true;
}
export function startSchism(G: GameState, ev: EventWarning) {
  const E = G.events!,
    sides = ev.sides || schismSides(G),
    wars: [FactionId, FactionId][] = [];
  const fs = Object.keys(sides).filter((f) => G.factions[f].alive);
  fs.forEach((a) => {
    fs.forEach((b) => {
      if (a < b && sides[a] !== sides[b]) {
        changeRel(G, a, b, -CFG.schismRel);
        changeRel(G, b, a, -CFG.schismRel);
      }
    });
  });
  log(
    G,
    'event',
    `Rival popes now sit in Rome and Avignon. For Rome: ${listNames(
      G,
      fs.filter((f) => sides[f] === 'rome'),
    )}. For Avignon: ${listNames(
      G,
      fs.filter((f) => sides[f] === 'avignon'),
    )}.`,
    fs,
    null,
  );
  // Some neighbours on rival sides go to war over it: never allies, nor courts under a truce. A computer court
  // may declare war on the player, never the other way round.
  const pairs: [FactionId, FactionId][] = [];
  fs.forEach((a) => {
    fs.forEach((b) => {
      if (a === b || sides[a] === sides[b] || G.factions[a].isPlayer) return;
      if (G.factions[b].isPlayer ? false : a > b) return;
      if (!borders(G, a, b) || allied(G, a, b) || atWar(G, a, b) || G.truces[pairKey(a, b)]) return;
      pairs.push([a, b]);
    });
  });
  shuffle(G, pairs).forEach((pr) => {
    if (wars.length >= CFG.schismWars || G.rand() >= CFG.schismWarChance) return;
    let a = pr[0],
      b = pr[1];
    if (!G.factions[b].isPlayer && factionStrength(G, b) > factionStrength(G, a)) {
      a = pr[1];
      b = pr[0];
    }
    if (wars.some((w) => G.factions[w[1]].isPlayer && G.factions[b].isPlayer)) return; // at most one schism war on the player
    if (declareWar(G, a, b, { schism: true, noCall: true })) wars.push([a, b]);
  });
  E.active.push({ type: 'schism', start: G.turn, end: G.turn + CFG.schismTurns, sides: sides, wars: wars });
}
export function endSchism(G: GameState, a: GameEvent) {
  (a.wars || []).forEach((w) => {
    if (atWar(G, w[0], w[1])) makePeace(G, w[0], w[1]);
  });
  log(
    G,
    'event',
    'The schism is healed: one pope again sits in Rome, and the wars fought over it are ended.',
    Object.keys(a.sides || {}),
    null,
  );
}
export function listNames(G: GameState, fs: FactionId[]) {
  return fs.length ? fs.map((f) => fname(G, f).replace(/^The /, 'the ')).join(', ') : 'nobody';
}
// One landing: on a coastal province held by a court of three provinces or more, never its capital nor where its
// leader stands, the richer the likelier. The raiders come a little stronger or weaker than the garrison.
export function raid(G: GameState, type: string) {
  const cands = COASTS[type]
    .map((id) => G.byId[id])
    .filter((p) => {
      const F = G.factions[p.owner];
      return p && F && F.alive && size(G, p.owner) >= 3 && p.i !== F.capital && !p.u.lead;
    });
  if (!cands.length) return;
  let sum = 0;
  cands.forEach((p) => {
    sum += p.wealth + 1;
  });
  let x = G.rand() * sum,
    t = cands[cands.length - 1];
  for (let i = 0; i < cands.length; i++) {
    x -= cands[i].wealth + 1;
    if (x < 0) {
      t = cands[i];
      break;
    }
  }
  const f = t.owner,
    F = G.factions[f],
    who = type === 'vikings' ? 'Vikings' : 'Pirates';
  const D = defendStrength(t.u, t.q, null, boostOf(G, f)) * wall(t),
    want = D * (CFG.raidMin + G.rand() * (CFG.raidMax - CFG.raidMin));
  let n = CFG.raidBase,
    u = mixArmy(RAIDER_MIX[type], n);
  while (attackStrength(u, 1, t.u, null) < want && n < CFG.raidCap) {
    n++;
    u = mixArmy(RAIDER_MIX[type], n);
  }
  const r = fight(G, attackStrength(u, 1, t.u, null), defendStrength(t.u, t.q, u, boostOf(G, f)) * wall(t));
  const loot = Math.min(Math.floor(F.gold), CFG.raidLoot + t.wealth * 8);
  if (r.win) {
    F.gold -= loot;
    F.lost++;
    t.prev = f;
    t.prevTurn = G.turn;
    t.owner = REBELS;
    t.u = takeLosses(u, r.loss);
    t.q = 1;
    t.fresh = {};
    t.unrest = 0;
    t.level = Math.max(1, t.level - 1);
    syncMen(t);
    G.orders = (G.orders || []).filter((o) => o.from !== t.i);
    log(
      G,
      'event2',
      `${who} (${n}) landed in ${t.name}, beat ${fname(G, f).replace(/^The /, 'the ')}, carried off ${loot} gold and now hold it.`,
      [f],
      t.i,
    );
  } else {
    t.u = takeLosses(t.u, r.loss);
    syncMen(t);
    log(G, 'event2', `${who} (${n}) landed in ${t.name} and were beaten off by ${fname(G, f).replace(/^The /, 'the ')}.`, [f], t.i);
  }
}
// The events under way, each turn: raids land, the schism ends.
export function runEvents(G: GameState) {
  ((G.events && G.events.active) || []).forEach((a) => {
    if ((a.type === 'vikings' || a.type === 'pirates') && a.start < G.turn && G.turn < a.end) raid(G, a.type);
    if (a.type === 'schism' && G.turn === a.end) endSchism(G, a);
  });
}
// A province rises: its garrison falls back to the strongest neighbouring province of its court, if any, and rebels hold it.
export function breakAway(G: GameState, p: Province) {
  const f = p.owner;
  let to: Province | null = null;
  p.adj.forEach((j) => {
    const q = G.provinces[j];
    if (q.owner === f && (!to || q.men > to.men)) to = q;
  });
  if (to && p.men) merge(to as Province, p.u, p.q);
  p.prev = f;
  p.prevTurn = G.turn;
  p.owner = REBELS;
  p.q = 0;
  p.fresh = {};
  p.unrest = 0;
  const rn = Math.round((2 + p.wealth * 0.9 + G.rand() * 3) * CFG.rebelLevy);
  p.u = mixArmy(REBEL_MIX, rn);
  if (CFG.rebelMaa && Math.round(rn * CFG.rebelMaa)) p.u.maa = Math.round(rn * CFG.rebelMaa);
  syncMen(p);
  G.orders = (G.orders || []).filter((o) => o.from !== p.i);
}
// A failed harvest's toll each turn: a share of every garrison in the hungry land, the leader excepted.
export function famineTurn(G: GameState) {
  G.provinces.forEach((p) => {
    if (!((p.famine ?? 0) > 0)) return;
    for (const k in p.u) {
      if (k === 'lead' || !(p.u[k] > 0)) continue;
      const x = p.u[k] * CFG.harvestLoss,
        d = Math.floor(x) + (G.rand() < x - Math.floor(x) ? 1 : 0);
      p.u[k] -= d;
      if (!p.u[k]) delete p.u[k];
    }
    syncMen(p);
    p.famine!--;
  });
}
// The events a player should know of: the one announced and those under way.
export function eventStatus(G: GameState) {
  const E: Partial<Events> = G.events || {};
  return { warn: E.warn || null, active: (E.active || []).filter((a) => a.end > G.turn), next: E.next };
}
