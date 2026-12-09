// Battle odds, fighting, and casualties.

import { addArmy, copyArmy, KINDS, syncMen, total, UNITS } from './army.ts';
import { CFG } from './config.ts';
import { attackStrength, boostOf, defendStrength, winProb } from './queries.ts';
import type { Army, FactionId, GameState, Kind, Order, ProvIndex, Province } from './types.ts';
import { clamp } from './util.ts';

// What f has ordered against a province, and the odds against its current garrison.
export function attackPreview(G: GameState, f: FactionId, to: ProvIndex) {
  const t = G.provinces[to],
    u: Army = {},
    from: Order[] = [];
  let qm = 0;
  G.orders.forEach((o) => {
    if (o.f !== f || o.to !== to) return;
    addArmy(u, o.u);
    qm += o.men * G.provinces[o.from].q;
    from.push(o);
  });
  const men = total(u),
    q = men ? qm / men : 0,
    odds = assaultOdds(G, u, q, t, f);
  return { men: men, u: u, q: q, strength: odds.strength, from: from, defence: odds.defence, chance: t.owner === f ? 1 : odds.chance };
}
// The odds of one army, by kind and quality, taking a province from its present garrison.
export function assaultOdds(G: GameState, u: Army, q: number, t: Province, f: FactionId) {
  const str = attackStrength(u, q, t.u, boostOf(G, f)),
    def = defendStrength(t.u, t.q, u, boostOf(G, t.owner)) * wall(t);
  return { strength: str, defence: def, chance: winProb(str, def) };
}

// One fight. Returns whether side A won, the winner's share of men lost, and the loser's (lloss).
export function fight(G: GameState, A: number, D: number) {
  if (D <= 0) return { win: true, p: 1, loss: 0 };
  const p = winProb(A, D),
    win = G.rand() < p;
  const loss = clamp(CFG.winnerLoss * (win ? D / A : A / D) * (0.7 + 0.6 * G.rand()), 0.05, 0.9);
  return { win: win, p: p, loss: loss, lloss: loserLoss(win ? 1 - p : p) };
}
// The loser's share of men lost, from its own chance of winning: all of them with loserKeep 0.
export function loserLoss(pl: number) {
  return clamp(1 - (CFG.loserKeep as number) * pl, 0.05, 1);
}
// A beaten army's survivors, without its leader (leaderFalls sees to him): none when every man is lost.
export function beaten(u: Army, l: number) {
  if (!(l < 1)) return {};
  const s = takeLosses(u, l);
  delete s.lead;
  return s;
}
// The army after losing a share of its men: at least one survives, and casualties fall unevenly,
// the flimsiest kinds first. weights (by kind) tilt them further, as on a retreat.
export function takeLosses(u: Army, loss: number, weights?: Record<Kind, number>): Army {
  if (u.lead) {
    const rest = copyArmy(u);
    delete rest.lead;
    const kept: Army = total(rest) ? takeLosses(rest, loss, weights) : {};
    kept.lead = u.lead;
    return kept;
  } // a leader dies only with a lost battle
  const m = total(u),
    dead = Math.min(m - 1, Math.round(m * loss));
  const r = copyArmy(u);
  if (dead <= 0) return r;
  const w: Record<Kind, number> = {};
  let tw = 0,
    k: Kind;
  for (k in r) {
    w[k] = r[k] * (1.5 - UNITS[k].coh) * (weights && weights[k] != null ? weights[k] : 1);
    tw += w[k];
  }
  const rem: [Kind, number][] = [];
  let got = 0;
  for (k in r) {
    const x = (dead * w[k]) / tw,
      f = Math.min(r[k], Math.floor(x));
    r[k] -= f;
    got += f;
    rem.push([k, x - f]);
  }
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0, idle = 0; got < dead && idle < rem.length; i = (i + 1) % rem.length) {
    const kk = rem[i][0];
    if (r[kk] > 0) {
      r[kk]--;
      got++;
      idle = 0;
    } else idle++;
  }
  for (k in r) if (r[k] <= 0) delete r[k];
  return r;
}
export function retreatWeights() {
  const w: Record<Kind, number> = {};
  KINDS.forEach((k) => {
    if (UNITS[k].horse) w[k] = CFG.retreatHorse;
  });
  return w;
}
export function wall(t: Province) {
  return CFG.defenceBonus + 0.08 * (t.level - 1);
}
export function men(n: number, w: string) {
  return `${n} ${w}${n === 1 ? '' : 's'}`;
}
// Men join a garrison, averaging its quality.
export function merge(t: Province, u: Army, q: number) {
  const n = total(u);
  if (!n) return;
  t.q = (t.q * t.men + q * n) / (t.men + n);
  addArmy(t.u, u);
  syncMen(t);
}
