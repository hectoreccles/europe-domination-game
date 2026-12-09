// The turn played back battle by battle on the map.
import { h, render } from 'preact';
import type { FactionId, GameState, LogEntry, ProvIndex, Report, ReportArmy } from '../engine/types.ts';
import { Painted } from './components/common.tsx';
import { $, E, type Replay, type ReplayItem, type ReplayRoad, S } from './core.ts';

/** A battle as the playback shows it: a report with its armies. */
type Battle = Report & { armies: ReportArmy[] };

import { renderAll, renderPane } from './frame.ts';
import { flash, renderMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { replayDelay } from './menu.ts';
import { otherCard } from './panes/Chronicle.tsx';
import { SFX } from './sound.ts';
import { turnDone } from './turn.ts';

// After End turn the map goes back to where every army stood, and the turn is shown one battle at a
// time: power by power in the order of play, each with what it declared and the battles it started.
// A battle between several attackers belongs to the first of them in that order. The engine fights the
// battles in the same order and stops at a province of yours whose garrison may fall back; the playback
// stops there too (rp.wait) and shows the battle card, then carries on with your answer.
export function replaySpeed() {
  return replayDelay();
}
export const OPENING = 'Every army sets out at the same moment. Each turns bold when its battle comes up.';
export function itemText(it: ReplayItem) {
  return it.r ? it.r.text : it.l!.text;
}
export function replayItems(G: GameState, t0: number): ReplayItem[] {
  var log = G.log,
    i0 = 0,
    pre: Record<FactionId, LogEntry[]> = {},
    loose: LogEntry[] = [],
    post: LogEntry[] = [],
    out: ReplayItem[] = [],
    chain: { a: FactionId; b: FactionId } | null = null;
  const mark = S.logMark;
  if (mark !== 'start') {
    i0 = mark ? log.indexOf(mark) + 1 : 0;
    if (!i0) {
      i0 = log.length;
      while (i0 > 0 && log[i0 - 1]!.turn >= t0) i0--;
    } // no marker, as in a game loaded at a battle: go by the turn number
  }
  for (var i = i0; i < log.length; i++) {
    var l = log[i]!;
    if (otherCard(G, l)) continue;
    if (l.type === 'tech' || l.type === 'clash' || l.type === 'capture' || l.type === 'repulse') continue; // battles come from the reports
    if (l.type === 'fall' || l.type === 'victory' || l.type === 'card' || l.turn > t0) {
      post.push(l);
      continue;
    }
    // Allies answering a call and neighbours joining in are listed with the declaration that caused them.
    var joins =
      chain &&
      (l.type === 'coalition' || (l.type === 'war' && l.text.indexOf('honoured their alliance') >= 0)
        ? l.who[1] === chain.a
        : l.type === 'diplo' && l.who[1] === chain.b);
    var f = joins ? chain!.a : l.who[0];
    if (!joins) chain = l.type === 'war' || l.type === 'betrayal' ? { a: l.who[0]!, b: l.who[1]! } : null;
    if (f != null && G.factions[f]) (pre[f] = pre[f] || []).push(l);
    else loose.push(l);
  }
  // While the turn waits at a battle of yours the list ends there. The battle stands in as its last
  // entry, so that a meeting in the field on the way to it is shown before you answer.
  var B = G.pending ? E.pendingBattle(G) : null;
  var reps = (B ? G.reports.concat([{ type: 'wait', where: B.where, armies: B.attackers } as unknown as Report]) : G.reports) as Battle[],
    used: number[] = [],
    rank: Record<FactionId, number> = {};
  G.order.forEach(function (x, k) {
    rank[x] = k;
  });
  function leader(r: Battle) {
    var fs =
      r.type === 'clash'
        ? r.who
        : r.armies.map(function (a) {
            return a.f;
          });
    return fs.slice().sort(function (a, b) {
      return rank[a]! - rank[b]!;
    })[0];
  }
  G.order.forEach(function (x) {
    (pre[x] || []).forEach(function (l) {
      out.push({ f: x, l: l });
    });
    reps.forEach(function (r, k) {
      if (used[k] || leader(r) !== x) return;
      // A meeting in the field comes before the siege its winner marches on to.
      if (r.type !== 'clash')
        reps.forEach(function (c, j) {
          if (used[j] || c.type !== 'clash') return;
          if (
            c.armies.some(function (a) {
              return (
                a.left > 0 &&
                a.to === r.where &&
                r.armies.some(function (b) {
                  return b.f === a.f;
                })
              );
            })
          ) {
            used[j] = 1;
            out.push({ f: x, r: c });
          }
        });
      used[k] = 1;
      out.push({ f: x, r: r });
    });
  });
  for (var w = 0; w < out.length; w++) if (out[w]!.r && out[w]!.r!.type === 'wait') return out.slice(0, w);
  loose.concat(post).forEach(function (l) {
    out.push({ f: null, l: l });
  });
  return out;
}
export function startReplay(items: ReplayItem[], speed: number) {
  var G = S.G,
    V = { men: G.mid!.men.slice(), owner: G.mid!.owner.slice() },
    armies: Replay['armies'] = {},
    road: ReplayRoad[] = [];
  // Every army set out at the same moment: the replay opens with all of them on the road, as faint arrows,
  // those whose battles are still to come too. Each turns bold when its battle comes up.
  var all: ReportArmy[] = [];
  G.reports.forEach(function (r) {
    all = all.concat(r.armies!);
  });
  if (G.pending)
    (G.pending.todo || G.pending.targets).forEach(function (i) {
      all = all.concat(G.pending!.armies[i] as unknown as ReportArmy[]);
    });
  all.forEach(function (a) {
    var k = a.f + '>' + a.to;
    if (armies[k]) return;
    armies[k] = { from: a.from, gone: false };
    a.from.forEach(function (x) {
      road.push({ k: k, f: a.f, from: x.p, to: a.to, men: x.men, atk: true, faint: true, color: G.factions[a.f]!.color });
    });
  });
  $('pops').replaceChildren();
  S.logSeen = G.log.length;
  var rp: Replay = (S.replay = {
    items: items,
    i: -1,
    view: V,
    armies: armies,
    road: road,
    arrows: [],
    ring: null,
    timer: null,
    t0: S.t0!,
    speed: speed,
    wait: false,
    settled: true,
  });
  S.tab = 'chronicle';
  if (window.innerWidth <= 1080) $('mapcard').scrollIntoView({ block: 'start' }); // on one column the map is what to watch
  renderAll();
  if (!road.length) {
    stepReplay();
    return;
  }
  drawReplay();
  rp.timer = setTimeout(function () {
    if (S.replay === rp) stepReplay();
  }, speed * 0.9);
}
export function leave(rp: Replay, k: string) {
  var a = rp.armies[k];
  if (a) a.gone = true; // its faint arrow gives way to the battle's
}
// The armies of a battle set out: arrows on the map, and the province as it stood when they arrived.
export function marchReplay(rp: Replay, r: Battle) {
  var G = S.G,
    V = rp.view;
  r.armies.forEach(function (a) {
    leave(rp, a.f + '>' + a.to);
    a.from.forEach(function (x) {
      rp.arrows.push({
        f: a.f,
        from: x.p,
        to: a.to,
        men: a.from.length === 1 && a.arrived != null ? a.arrived : x.men,
        atk: true,
        color: G.factions[a.f]!.color,
      });
    });
  });
  if (r.type !== 'clash') {
    V.owner[r.where] = r.before!.owner;
    V.men[r.where] = r.before!.men;
    rp.ring = r.where;
  }
  rp.settled = false;
}
// The next entry: the armies march, and a little later the battle is decided. At the end of what has
// happened so far the replay is over, or it waits for your answer.
export function stepReplay() {
  const rp = S.replay,
    G = S.G;
  if (!rp) return;
  if (++rp.i >= rp.items.length) {
    if (G.pending) waitReplay(rp);
    else finishReplay();
    return;
  }
  var r = rp.items[rp.i]!.r as Battle | undefined;
  rp.arrows = [];
  rp.ring = null;
  if (r) {
    marchReplay(rp, r);
    SFX.tick();
  }
  rp.timer = setTimeout(
    function () {
      if (S.replay !== rp) return;
      if (!r) {
        stepReplay();
        return;
      }
      settleReplay(rp, r);
      rp.timer = setTimeout(function () {
        if (S.replay === rp) stepReplay();
      }, rp.speed * 0.45);
    },
    rp.speed * (r ? 0.55 : 0.6),
  );
  drawReplay();
}
// The battle is over: the province shows its new owner and garrison, and only the winner’s arrow is left.
export function settleReplay(rp: Replay, r: Battle, quiet?: boolean) {
  var V = rp.view;
  rp.settled = true;
  if (r.type === 'clash') {
    rp.arrows = rp.arrows.filter(function (o) {
      return o.f === r.winner;
    });
    var w = r.armies.filter(function (a) {
      return a.f === r.winner;
    })[0];
    if (w && w.from.length === 1 && rp.arrows[0]) rp.arrows[0].men = w.left;
  } else {
    const fled = r.fled as { to: ProvIndex; left: number } | undefined;
    V.owner[r.where] = r.after!.owner;
    V.men[r.where] = r.after!.men;
    if (fled && fled.left > 0) V.men[fled.to]! += fled.left;
    r.armies.forEach(function (a) {
      if (a.back && V.owner[a.back.p] === a.f) V.men[a.back.p]! += a.back.men;
    });
    rp.arrows =
      r.type === 'capture'
        ? rp.arrows.filter(function (o) {
            return o.f === r.after!.owner;
          })
        : [];
    if (r.type === 'capture' && !quiet) flash(r.where);
  }
  if (!quiet) drawReplay();
}
export function drawReplay() {
  var rp = S.replay!,
    it = rp.items[rp.i],
    el = $('rpline');
  renderMap();
  renderPane();
  if (it) {
    render(h(Painted, { text: itemText(it) }), el);
    el.hidden = false;
  } else if (rp.i < 0) {
    render(OPENING, el);
    el.hidden = false;
  }
}
// The turn has reached a province of yours that may fall back: the attackers are on the road, the
// battle card is up, and the playback waits for the answer.
export function waitReplay(rp: Replay) {
  var G = S.G,
    B = E.pendingBattle(G)!,
    V = rp.view;
  rp.i = rp.items.length - 1;
  rp.wait = true;
  rp.timer = null;
  rp.arrows = [];
  rp.ring = B.where;
  B.attackers.forEach(function (a) {
    leave(rp, a.f + '>' + B.where);
    a.sources.forEach(function (x) {
      rp.arrows.push({
        f: a.f,
        from: x.p,
        to: B.where,
        men: a.sources.length === 1 ? a.men : x.men,
        atk: true,
        color: G.factions[a.f]!.color,
      });
    });
  });
  V.owner[B.where] = G.provinces[B.where]!.owner;
  V.men[B.where] = G.provinces[B.where]!.men;
  S.retreatTo = null;
  $('rpline').hidden = true;
  SFX.order();
  renderAll();
}
// The replay stops, by itself or because it was skipped. With a battle of yours still to answer it runs
// straight on to that battle. Otherwise the map shows the turn’s result, and the Chronicle stays open
// on the list of the turn.
export function finishReplay() {
  var rp = S.replay;
  if (!rp) return;
  if (S.G.pending) {
    if (rp.wait) {
      renderOrders();
      return;
    }
    clearTimeout(rp.timer!);
    var cur = rp.items[rp.i];
    if (cur && cur.r && !rp.settled) settleReplay(rp, cur.r as Battle, true);
    while (++rp.i < rp.items.length) {
      var r = rp.items[rp.i]!.r as Battle | undefined;
      if (r) {
        rp.arrows = [];
        marchReplay(rp, r);
        settleReplay(rp, r, true);
      }
    }
    waitReplay(rp);
    return;
  }
  clearTimeout(rp.timer!);
  S.replay = null;
  S.lastTurn = { turn: rp.t0, items: rp.items };
  S.chron = 'turn';
  $('rpline').hidden = true;
  turnDone(true);
}
