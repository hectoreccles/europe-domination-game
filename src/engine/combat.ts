// @ts-nocheck: typed in a later pass
// Battle odds, fighting, and casualties.
import { KINDS, UNITS, addArmy, copyArmy, syncMen, total } from './army.ts';
import { CFG } from './config.ts';
import { attackStrength, boostOf, defendStrength, winProb } from './queries.ts';
import { clamp } from './util.ts';

// What f has ordered against a province, and the odds against its current garrison.
export function attackPreview(G, f, to) {
  let t = G.provinces[to],
    u = {},
    qm = 0,
    from = [];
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
export function assaultOdds(G, u, q, t, f) {
  const str = attackStrength(u, q, t.u, boostOf(G, f)),
    def = defendStrength(t.u, t.q, u, boostOf(G, t.owner)) * wall(t);
  return { strength: str, defence: def, chance: winProb(str, def) };
}

// One fight. Returns whether side A won and the winner's share of men lost.
export function fight(G, A, D) {
  if (D <= 0) return { win: true, p: 1, loss: 0 };
  const p = winProb(A, D),
    win = G.rand() < p;
  const loss = clamp(CFG.winnerLoss * (win ? D / A : A / D) * (0.7 + 0.6 * G.rand()), 0.05, 0.9);
  return { win: win, p: p, loss: loss };
}
// The army after losing a share of its men: at least one survives, and casualties fall unevenly,
// the flimsiest kinds first. weights (by kind) tilt them further, as on a retreat.
export function takeLosses(u, loss, weights) {
  if (u.lead) {
    const rest = copyArmy(u);
    delete rest.lead;
    const kept = total(rest) ? takeLosses(rest, loss, weights) : {};
    kept.lead = u.lead;
    return kept;
  } // a leader dies only with a lost battle
  const m = total(u),
    dead = Math.min(m - 1, Math.round(m * loss));
  const r = copyArmy(u);
  if (dead <= 0) return r;
  let w = {},
    tw = 0,
    k;
  for (k in r) {
    w[k] = r[k] * (1.5 - UNITS[k].coh) * (weights && weights[k] != null ? weights[k] : 1);
    tw += w[k];
  }
  let rem = [],
    got = 0;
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
  const w = {};
  KINDS.forEach((k) => {
    if (UNITS[k].horse) w[k] = CFG.retreatHorse;
  });
  return w;
}
export function wall(t) {
  return CFG.defenceBonus + 0.08 * (t.level - 1);
}
export function men(n, w) {
  return `${n} ${w}${n === 1 ? '' : 's'}`;
}
// Men join a garrison, averaging its quality.
export function merge(t, u, q) {
  const n = total(u);
  if (!n) return;
  t.q = (t.q * t.men + q * n) / (t.men + n);
  addArmy(t.u, u);
  syncMen(t);
}
