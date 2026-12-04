// Resolving a turn's orders: battles, sieges and retreats.

import { gene } from './ai/brains.ts';
import { addArmy, copyArmy, drawArmy, subArmy, syncMen, total } from './army.ts';
import { cardEarned, dealEarned } from './cards.ts';
import { assaultOdds, beaten, fight, loserLoss, men, merge, retreatWeights, takeLosses, wall } from './combat.ts';
import { CFG, REBELS } from './config.ts';
import { declareWar } from './diplomacy.ts';
import { disband, leaderFalls } from './leaders.ts';
import { dropMarch, marchById } from './marches.ts';
import {
  allied,
  attackStrength,
  atWar,
  availableArmy,
  boostOf,
  changeRel,
  defendStrength,
  fname,
  hostile,
  log,
  roadsOut,
  size,
  strengthOf,
} from './queries.ts';
import { snapshot } from './turn.ts';
import type { Army, Attacker, FactionId, Fled, GameState, Pending, ProvIndex, Province, RetreatOption } from './types.ts';
import { checkVictory, eliminate } from './victory.ts';

// Carries out every order: the first half up to the retreat decision, then the battles.
export function resolveOrders(G: GameState) {
  beginResolve(G);
  finishResolve(G);
}
export function beginResolve(G: GameState) {
  const orders = G.orders;
  G.orders = [];
  G.reports = [];
  const lastTaker: Record<FactionId, FactionId> = {};

  // 1. Every army leaves home at once.
  const used: Record<ProvIndex, Army> = {},
    armies: Record<string, Attacker> = {},
    list: Attacker[] = [];
  orders.forEach((o) => {
    const p = G.provinces[o.from],
      march = o.march != null ? marchById(G, o.march) : null;
    const ok = G.factions[o.f] && G.factions[o.f].alive && p.owner === o.f && p.adj.indexOf(o.to) >= 0;
    const free: Army = ok ? subArmy(availableArmy(p), used[o.from] || {}) : {},
      m: Army = {};
    for (const k in o.u) {
      const n = Math.min(o.u[k], free[k] || 0);
      if (n > 0) m[k] = n;
    }
    const mm = total(m);
    if (mm <= 0) {
      dropMarch(G, march);
      return;
    }
    if (march) {
      march.at = o.to;
      march.u = copyArmy(m);
      march.men = mm;
    }
    used[o.from] = addArmy(used[o.from] || {}, m);
    const key = `${o.f}>${o.to}`;
    let a = armies[key];
    if (!a) {
      a = armies[key] = { f: o.f, to: o.to, u: {}, men: 0, qm: 0, from: [] } as unknown as Attacker; // q is set below, once all have left
      list.push(a);
    }
    addArmy(a.u, m);
    a.men += mm;
    a.qm += mm * p.q;
    a.from.push({ p: o.from, u: m, men: mm });
  });
  Object.keys(used).forEach((i) => {
    const p = G.provinces[+i];
    subArmy(p.u, used[+i]);
    syncMen(p);
  });
  list.forEach((a) => {
    a.q = a.qm / a.men;
    a.start = a.men;
    a.startU = copyArmy(a.u);
  });

  // 2. Marches between your own provinces arrive before any fighting.
  list.forEach((a) => {
    const t = G.provinces[a.to];
    if (t.owner !== a.f) return;
    merge(t, a.u, a.q);
    a.done = true;
  });
  const attacks = list.filter((a) => !a.done);
  G.mid = snapshot(G); // the map with every attacking army on the road

  // 3. Attacking a neighbour you were at peace with is a declaration of war.
  attacks.forEach((a) => {
    const d = G.provinces[a.to].owner;
    if (d !== REBELS && !atWar(G, a.f, d) && G.factions[d].alive) {
      const I = G.factions[a.f].intent;
      declareWar(G, a.f, d, I && I.o === d && I.coalition ? { coalition: true } : undefined);
    }
  });

  // 4. Armies marching on each other's homes meet in the field.
  attacks.forEach((a) => {
    if (a.done) return;
    const home = a.from[0].p;
    attacks.forEach((b) => {
      if (a.done || b.done || a === b || b.to !== home) return;
      if (!b.from.some((s) => s.p === a.to) || !hostile(G, a.f, b.f)) return;
      const r = fight(G, attackStrength(a.u, a.q, b.u, boostOf(G, a.f)), attackStrength(b.u, b.q, a.u, boostOf(G, b.f)));
      const w = r.win ? a : b,
        l = r.win ? b : a,
        am = a.men,
        bm = b.men;
      const text =
        fname(G, w.f) +
        ' (' +
        w.men +
        ') met ' +
        fname(G, l.f) +
        ' (' +
        l.men +
        ') in the field between ' +
        G.provinces[a.to].name +
        ' and ' +
        G.provinces[b.to].name +
        ' and ' +
        (CFG.loserKeep ? 'beat them.' : 'destroyed them.');
      w.u = takeLosses(w.u, r.loss);
      w.men = total(w.u);
      const lostLead = l.u.lead;
      if (w.u.lead) cardEarned(G, w.f, l.f, a.to);
      l.u = beaten(l.u, r.lloss!);
      l.men = total(l.u);
      if (l.men) sendHome(G, l);
      l.u = {};
      l.men = 0;
      l.done = true;
      G.factions[w.f].battlesWon++;
      G.factions[l.f].battlesLost++;
      log(G, 'clash', text, [w.f, l.f], a.to);
      if (!G.sim)
        G.reports.push({
          type: 'clash',
          who: [a.f, b.f],
          where: a.to,
          text: text,
          winner: w.f,
          loser: l.f,
          armies: [
            { f: a.f, to: a.to, men: am, u: a.startU!, left: a.men, from: a.from },
            { f: b.f, to: b.to, men: bm, u: b.startU!, left: b.men, from: b.from },
          ],
        });
      if (lostLead)
        leaderFalls(
          G,
          l.f,
          l === a ? r.p : 1 - r.p,
          l.from[0].p,
          l.from.map((s) => s.p),
          w.f,
          null,
        );
    });
  });
  attacks.forEach((a) => {
    if (!a.done && !G.factions[a.f].alive) disband(G, a);
  }); // a court that fell in the field

  // 5. The battles for each province are fought in the order of play (see siegeOrder). Every attacked
  //    garrison with a way out may fall back: the computer decides now, the player is asked when the
  //    turn reaches that province.
  const byTarget: Record<ProvIndex, Attacker[]> = {};
  attacks.forEach((a) => {
    if (!a.done && a.men > 0) (byTarget[a.to] = byTarget[a.to] || []).push(a);
  });
  const P = (G.pending = {
    targets: Object.keys(byTarget).map(Number),
    armies: byTarget,
    lastTaker: lastTaker,
    decisions: {},
    queue: [],
  } as unknown as Pending);
  P.todo = siegeOrder(G, P);
  P.todo.forEach((i) => {
    const t = G.provinces[i],
      r = retreatOption(G, t, byTarget[i], P.targets);
    if (!r.can) return;
    if (G.manual && t.owner === G.player) P.queue.push(i);
    else if (aiRetreats(G, t, r)) P.decisions[i] = r.to!; // set whenever r.can
  });
  return runSieges(G);
}

// The order the provinces under attack are fought for: each belongs to the first of its attackers in
// the order of play, and one power's battles go by province.
export function siegeOrder(G: GameState, P: Pick<Pending, 'armies' | 'targets'>) {
  const rank: Record<FactionId, number> = {};
  G.order.forEach((f, k) => {
    rank[f] = k;
  });
  function lead(i: ProvIndex) {
    let m = 1e9;
    P.armies[i].forEach((a) => {
      if (rank[a.f] != null && rank[a.f] < m) m = rank[a.f];
    });
    return m;
  }
  return P.targets.slice().sort((a, b) => lead(a) - lead(b) || a - b);
}
// Fights the battles still to come, in order. A garrison that falls back leaves just before its
// attackers arrive. Stops, returning true, at a province the player has yet to answer for.
export function runSieges(G: GameState) {
  const P = G.pending;
  if (!P) return false;
  if (!P.todo) {
    // a game saved at a battle by an older version
    P.todo = siegeOrder(G, P);
    P.queue.sort((a, b) => P.todo.indexOf(a) - P.todo.indexOf(b));
  }
  while (P.todo.length) {
    const i = P.todo[0];
    // A battle of the player's whose attackers are all gone (their court fell earlier this turn) is not asked.
    if (P.queue.indexOf(i) >= 0 && !P.armies[i].some((a) => a.men > 0 && G.factions[a.f].alive)) P.queue.splice(P.queue.indexOf(i), 1);
    if (P.queue.indexOf(i) >= 0) return true;
    P.todo.shift();
    const atk = (P.armies[i] = P.armies[i].filter((a) => a.men > 0 && G.factions[a.f].alive)); // a court that has fallen sends nobody
    if (!atk.length) continue;
    const fled = P.decisions[i] != null ? retreat(G, G.provinces[i], atk, P.decisions[i], P.targets) : null;
    siege(G, G.provinces[i], atk, P.lastTaker, fled);
  }
  return false;
}

// The second half: whatever battles are left, then the reckoning. A garrison nobody answered for
// stands. A defender facing several armies splits its garrison between them, then the victors fight
// it out for the province.
export function finishResolve(G: GameState) {
  const P = G.pending,
    lastTaker = P ? P.lastTaker : {};
  if (P) {
    P.queue = [];
    runSieges(G);
  }
  G.pending = null;
  dealEarned(G);
  G.order.forEach((f) => {
    if (G.factions[f].alive && size(G, f) === 0) eliminate(G, f, lastTaker[f] || REBELS);
  });
  checkVictory(G);
}

// Whether the garrison of t can fall back from the armies atk, where to, and what it costs:
// retreatToll of what losing would cost (or, with loserKeep 0, of its men times the attackers' chance).
// attacked lists every province under attack this turn; nobody falls back into one of those.
export function retreatOption(G: GameState, t: Province, atk: Attacker[], attacked: ProvIndex[]) {
  let d = t.owner,
    all = {},
    qm = 0,
    n = 0;
  atk.forEach((a) => {
    addArmy(all, a.u);
    qm += a.men * a.q;
    n += a.men;
  });
  const p = t.men ? assaultOdds(G, all, n ? qm / n : 0, t, (atk.length ? atk[0].f : null) as FactionId).chance : 1;
  const outs =
    d === REBELS || !t.men
      ? []
      : t.adj.filter((j) => {
          const q = G.provinces[j];
          return q.owner === d && attacked.indexOf(j) < 0;
        });
  outs.sort(
    (a, b) =>
      (t.u.lead ? roadsOut(G, d, b) - roadsOut(G, d, a) : 0) ||
      G.provinces[b].men - G.provinces[a].men ||
      G.provinces[b].wealth - G.provinces[a].wealth,
  );
  const share = CFG.loserKeep ? CFG.retreatToll * loserLoss(1 - p) : CFG.retreatToll * p,
    kept = outs.length ? takeLosses(t.u, share, retreatWeights()) : copyArmy(t.u),
    left = total(kept);
  return {
    can: outs.length > 0,
    p: p,
    share: share,
    outs: outs,
    to: outs.length ? outs[0] : null,
    lost: t.men - left,
    left: left,
    keptU: kept,
  };
}
export function aiRetreats(G: GameState, t: Province, r: RetreatOption) {
  if (r.can && t.u.lead) return r.p >= gene(G, t.owner, 'leaderFlee'); // the leader is not risked on poor odds
  return r.can && t.men >= 3 && r.p >= gene(G, t.owner, 'aiRetreatOdds');
}
// The garrison of t marches out to province `to` before the attackers arrive, paying the toll on the road.
export function retreat(G: GameState, t: Province, atk: Attacker[], to: ProvIndex | null, attacked: ProvIndex[]) {
  const r = retreatOption(G, t, atk, attacked);
  if (!r.can) return null;
  if (r.outs.indexOf(to as ProvIndex) < 0) to = r.to;
  const dest = G.provinces[to as ProvIndex],
    before = t.men,
    u0 = copyArmy(t.u);
  merge(dest, r.keptU, t.q);
  t.u = {};
  t.fresh = {};
  syncMen(t);
  return { to: to as ProvIndex, men: before, u: u0, left: r.left, lost: r.lost };
}

export function siege(G: GameState, t: Province, atk: Attacker[], lastTaker: Record<FactionId, FactionId>, fled: Fled | null) {
  const d = t.owner,
    Fd = G.factions[d],
    g = t.men,
    lines: string[] = [];
  const who = [d].concat(atk.map((a) => a.f));
  const defMen0 = g,
    defU0 = copyArmy(t.u);
  atk.forEach((a) => {
    a.arrived = a.men;
    a.arrivedU = copyArmy(a.u);
    a.vs = attackStrength(a.u, a.q, t.u, boostOf(G, a.f));
  });
  atk.sort((a, b) => b.vs! - a.vs!);
  const total0 = atk.reduce((s, a) => s + a.vs!, 0);
  // Split the garrison in proportion to each attacker's strength.
  const shares = atk.map((a) => (total0 ? Math.floor((g * a.vs!) / total0) : 0));
  let left = g - shares.reduce((s, x) => s + x, 0);
  for (let i = 0; left > 0; i = (i + 1) % shares.length, left--) shares[i]++;
  const pool = copyArmy(t.u);
  const shareU = shares.map((n) => {
    const s = drawArmy(pool, n);
    subArmy(pool, s);
    return s;
  });

  let defSurv: Army = {},
    defWon = false;
  const victors: Attacker[] = [],
    fleeing: Army = {};
  atk.forEach((a, i) => {
    const su = shareU[i],
      share = total(su),
      Fa = G.factions[a.f];
    const r = fight(G, attackStrength(a.u, a.q, su, boostOf(G, a.f)), defendStrength(su, t.q, a.u, boostOf(G, d)) * wall(t));
    a.chance = r.p;
    if (r.win) {
      const m0 = a.men;
      if (share > 0) {
        a.u = takeLosses(a.u, r.loss);
        a.men = total(a.u);
      }
      if (share > 0 && d !== REBELS) addArmy(fleeing, beaten(su, r.lloss!)); // the beaten defenders' survivors
      victors.push(a);
      Fa.battlesWon++;
      if (Fd) Fd.battlesLost++;
      if (a.u.lead && (share > 0 || fled)) cardEarned(G, a.f, d, t.i); // a garrison that fell back before the leader counts as beaten
      if (su.lead && d !== REBELS) leaderFalls(G, d, 1 - r.p, t.i, [], a.f, t.i);
      if (atk.length > 1)
        lines.push(
          share
            ? `${fname(G, a.f)} (${m0}) beat ${men(share, 'defender')} and lost ${m0 - a.men}.`
            : `${fname(G, a.f)} (${m0}) met no defenders.`,
        );
    } else {
      defWon = true;
      addArmy(defSurv, takeLosses(su, r.loss));
      Fa.battlesLost++;
      if (Fd) {
        Fd.battlesWon++;
        changeRel(G, d, a.f, -4);
        if (su.lead) cardEarned(G, d, a.f, t.i);
      }
      if (atk.length > 1)
        lines.push(
          `${fname(G, a.f)} (${a.men}) ${CFG.loserKeep ? 'were beaten by ' : 'were destroyed by '}${men(share, 'defender')}.`,
        );
      const al = a.u.lead;
      a.u = beaten(a.u, r.lloss!);
      a.men = total(a.u);
      if (a.men) sendHome(G, a);
      a.u = {};
      a.men = 0;
      if (al)
        leaderFalls(
          G,
          a.f,
          r.p,
          t.i,
          a.from.map((s) => s.p),
          d,
          t.i,
        );
    }
  });

  // Victors (the defender too, if it won any battle) fight for the province.
  let champ = (defWon ? { f: d, u: defSurv, men: total(defSurv), q: t.q, defender: true } : victors.shift()) as Attacker;
  victors.forEach((a) => {
    if (a.f !== champ.f && !hostile(G, a.f, champ.f) && allied(G, a.f, champ.f)) {
      // Allies don't fight each other: the smaller army goes home.
      const stay = strengthOf(a.u, a.q) > strengthOf(champ.u, champ.q) && !champ.defender ? a : champ;
      const go = stay === a ? champ : a;
      sendHome(G, go);
      lines.push(`${fname(G, go.f)} left ${t.name} to their allies.`);
      champ = stay;
      return;
    }
    const foe = champ.f;
    const cs = champ.defender
      ? defendStrength(champ.u, champ.q, a.u, boostOf(G, champ.f)) * wall(t)
      : attackStrength(champ.u, champ.q, a.u, boostOf(G, champ.f));
    const r = fight(G, attackStrength(a.u, a.q, champ.u, boostOf(G, a.f)), cs);
    if (r.win) {
      lines.push(`${fname(G, a.f)} (${a.men}) then beat ${fname(G, champ.f)} (${champ.men}).`);
      a.u = takeLosses(a.u, r.loss);
      a.men = total(a.u);
      const oc = champ;
      champ = a;
      if (oc.defender) {
        if (oc.f !== REBELS) addArmy(fleeing, beaten(oc.u, r.lloss!));
      } else if (oc.from) {
        oc.u = beaten(oc.u, r.lloss!);
        oc.men = total(oc.u);
        if (oc.men) sendHome(G, oc);
      }
      if (a.u.lead) cardEarned(G, a.f, oc.f, t.i);
      if (oc.u.lead && oc.f !== REBELS) leaderFalls(G, oc.f, 1 - r.p, t.i, oc.defender ? [] : oc.from.map((s) => s.p), a.f, t.i);
    } else {
      lines.push(`${fname(G, champ.f)} (${champ.men}) then beat ${fname(G, a.f)} (${a.men}).`);
      champ.u = takeLosses(champ.u, r.loss);
      champ.men = total(champ.u);
      if (champ.u.lead && champ.f !== REBELS) cardEarned(G, champ.f, a.f, t.i);
      const bl = a.u.lead;
      a.u = beaten(a.u, r.lloss!);
      a.men = total(a.u);
      if (a.men) sendHome(G, a);
      a.u = {};
      a.men = 0;
      if (bl)
        leaderFalls(
          G,
          a.f,
          r.p,
          t.i,
          a.from.map((s) => s.p),
          champ.f,
          t.i,
        );
    }
    // Rivals at peace who clash over the same prize resent it.
    if (foe !== REBELS && !atWar(G, a.f, foe)) {
      changeRel(G, a.f, foe, -10);
      changeRel(G, foe, a.f, -10);
    }
  });

  const atkMen = atk.map((a) => a.start);
  const names = atk.map((a) => `${fname(G, a.f)} (${a.start})`).join(' and ');
  let text: string, kind: string;
  if (champ.defender) {
    t.u = champ.u;
    addArmy(t.u, fleeing);
    syncMen(t);
    kind = 'repulse';
    text = `${fname(G, d)} held ${t.name} against ${names} (${defMen0} defenders).`;
  } else {
    const f = champ.f,
      Fa = G.factions[f];
    if (d !== REBELS) {
      t.prev = d;
      t.prevTurn = G.turn;
    }
    t.owner = f;
    t.u = champ.u;
    t.q = champ.q;
    t.fresh = {};
    syncMen(t);
    t.level = Math.max(1, t.level - 1);
    t.unrest = CFG.unrestTurns;
    Fa.captured++;
    Fa.lastGain[d] = G.turn;
    if (Fd) {
      Fd.lost++;
      Fd.lastLoss[f] = G.turn;
      changeRel(G, d, f, -10);
    }
    lastTaker[d] = f;
    if (total(fleeing)) {
      let fl: Province | null = null;
      t.adj.forEach((j) => {
        const q = G.provinces[j];
        if (q.owner === d && (!fl || q.men > fl.men)) fl = q;
      });
      if (fl) merge(fl, fleeing, t.q);
    }
    kind = 'capture';
    // When the garrison fell back from several attackers, the province was not won unopposed: they fought each other for it.
    const rivals = atk
      .filter((a) => a !== champ)
      .map((a) => `${fname(G, a.f)} (${a.start})`)
      .join(' and ');
    const gone = fled
      ? `, and ${fled.left === fled.men ? (fled.men === 1 ? 'their 1 man' : `all ${fled.men} of their men`) : `${fled.left} of their ${fled.men}${fled.men === 1 ? ' man' : ' men'}`} arrived.`
      : '';
    text =
      fled && atk.length > 1
        ? `${fname(G, f)} (${champ.start}) took ${t.name} after a battle with ${rivals}. ${fname(G, d)} had fallen back to ${G.provinces[fled.to].name} without a fight${gone}`
        : fled
          ? `${fname(G, f)} took ${t.name} unopposed: ${fname(G, d)} fell back to ${G.provinces[fled.to].name}${gone}`
          : `${fname(G, f)} took ${t.name} from ${fname(G, d)}${atk.length > 1 ? ` after a ${atk.length + 1}-way battle: ${names} against ${men(defMen0, 'defender')}` : ` (${atkMen[0]} vs ${defMen0})`}.`;
  }
  const quiet = kind === 'repulse' && d === REBELS && atk.length === 1 && atkMen[0]! < 6;
  if (!quiet) log(G, kind, text, who, t.i);
  if (!G.sim)
    G.reports.push({
      type: kind,
      who: who,
      where: t.i,
      text: text,
      lines: lines,
      winner: t.owner,
      loser: kind === 'capture' ? d : null,
      armies: atk.map((a) => ({
        f: a.f,
        to: t.i,
        men: a.start!,
        u: a.startU!,
        arrived: a.arrived,
        arrivedU: a.arrivedU,
        left: a.men,
        leftU: copyArmy(a.u),
        chance: a.chance,
        from: a.from,
        back: a.back || null,
      })),
      defMen: fled ? fled.men : defMen0,
      defU: fled ? fled.u : defU0,
      fled: fled || null,
      before: { owner: d, men: fled ? fled.men : defMen0 },
      after: { owner: t.owner, men: t.men, u: copyArmy(t.u) },
      seen: G.was ? G.was.men[t.i] : null,
    });
}

export function sendHome(G: GameState, a: Attacker) {
  const home = a.from.map((s) => G.provinces[s.p]).filter((p) => p.owner === a.f)[0];
  const n = a.men;
  if (home) merge(home, a.u, a.q);
  a.back = home ? { p: home.i, men: n } : null; // for the turn's record: where the army went
  a.u = {};
  a.men = 0;
}
