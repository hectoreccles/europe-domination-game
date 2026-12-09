// The Raise troops dialog, and holding − or + to keep counting.
import { h, render } from 'preact';
import type { Army, Faction, FactionId, GameState, Kind, ProvIndex } from '../engine/types.ts';
import { $, E, S } from './core.ts';
import { RecruitBody } from './dialogs/Recruit.tsx';
import { goldText } from './format.ts';
import { renderAll } from './frame.ts';
import { moveStep, refreshMove } from './map/orders.ts';
import { SFX } from './sound.ts';

// One overlay: pick a ready-made mix and a number of men, or set each kind in the table yourself.
// The presets are the computer's own mixes (E.presetMix), so the player buys the way the courts do.
export const MIX_NAME: Record<string, string> = { offensive: 'Offensive', balanced: 'Balanced', defensive: 'Defensive', custom: 'By kind' };
export const MIX_BLURB: Record<string, string> = {
  offensive: 'Knights and men-at-arms, to take land.',
  balanced: 'Your court’s usual mix.',
  defensive: 'Spearmen and archers, to hold it.',
  custom: 'Set each kind in the table.',
};
export function mixSplit(mix: Record<string, number>) {
  var tot = 0,
    ks = Object.keys(mix).filter(function (k) {
      return mix[k]! > 0;
    });
  ks.forEach(function (k) {
    tot += mix[k]!;
  });
  ks.sort(function (a, b) {
    return mix[b]! - mix[a]!;
  });
  return ks
    .slice(0, 3)
    .map(function (k) {
      return Math.round((mix[k]! / tot) * 100) + '% ' + E.UNITS[k as Kind].name.toLowerCase();
    })
    .join(' · ');
}
export function fillRecruit() {
  var R = S.rec!,
    G = S.G,
    F = G.factions[G.player!]!;
  if (R.mode !== 'custom') R.u = E.planMix(F, E.presetMix(G, G.player!, R.mode), R.n, Infinity).u;
}
// The most men of a mix the treasury pays for.
export function maxMen(G: GameState, me: FactionId, mode: string) {
  var F = G.factions[me]!,
    mx = E.presetMix(G, me, mode),
    n = 0;
  while (n < 999 && E.planMix(F, mx, n + 1, Infinity).cost <= F.gold) n++;
  return n;
}
// The most men of one kind the gold left over after the order u pays for.
export function maxKind(F: Faction, u: Army, k: Kind) {
  return Math.max(0, Math.floor((F.gold - E.armyCost(F, u)) / E.unitCost(F, k)));
}
// The screen opens on the mix last chosen; By kind starts empty.
export const REC_MODES: string[] = ['offensive', 'balanced', 'defensive', 'custom'];
export function lastMix() {
  var m: string | null = null;
  try {
    m = localStorage.getItem('edf-recmix');
  } catch (_e) {}
  return m && REC_MODES.indexOf(m) >= 0 ? m : 'offensive';
}
export function setMix(m: string) {
  var R = S.rec!,
    G = S.G;
  R.mode = m;
  try {
    localStorage.setItem('edf-recmix', m);
  } catch (_e) {}
  if (m === 'custom') R.u = {};
  else {
    R.n = Math.max(1, maxMen(G, G.player!, m));
    fillRecruit();
  }
}
export function openRecruit(i: ProvIndex) {
  S.rec = { at: i, mode: 'offensive', n: 1, u: {}, help: false };
  setMix(lastMix());
  $('recWhere').textContent = S.G.provinces[i]!.name;
  showRecruit();
  var d = $('recruit') as HTMLDialogElement;
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
export function showRecruit() {
  render(h(RecruitBody, {}), $('recBody'));
  $('recHelp').setAttribute('aria-pressed', String(S.rec!.help));
}
// What a kind is good and bad against, from the matchup table.
export function beats(k: Kind) {
  var good: string[] = [],
    bad: string[] = [];
  E.KINDS.forEach(function (j) {
    var v = E.VS[k][j];
    if (v >= 1.4) good.push(E.UNITS[j].name.toLowerCase());
    else if (v <= 0.7) bad.push(E.UNITS[j].name.toLowerCase());
  });
  return (good.length ? 'Beats ' + nameJoin(good) : 'No easy prey') + (bad.length ? '; weak against ' + nameJoin(bad) : '') + '.';
}
export function nameJoin(a: string[]) {
  return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
}
// An army in words, the leader by name: "Saladin with 12 spearmen, 4 knights".
export function armyText(G: GameState, f: FactionId, u: Army | null | undefined) {
  var v = E.copyArmy(u || {});
  delete v.lead;
  var s = E.describe(v),
    F = G.factions[f];
  return u && u.lead && F ? F.leader + (s ? ' with ' + s : '') : s;
}
export function leaderOf(G: GameState, f: FactionId) {
  var F = G.factions[f];
  return F && F.leader ? F.leader : 'Your leader';
}
export function signed(x: number) {
  return (x >= 0 ? '+' : '−') + goldText(Math.abs(x));
}
// A redraw keeps the same button elements, so a held − or + keeps counting.
export function refreshRecruit() {
  if (!S.rec!.help) showRecruit();
}
// One step of a − or + button: the men of a mix, or one kind (which turns the order into By kind, keeping its numbers).
export function recruitStep(b: Element) {
  var R = S.rec!,
    d = +(b.getAttribute('data-rstep') || b.getAttribute('data-kstep'))!,
    k = b.getAttribute('data-k') as Kind | null;
  if (!k) {
    R.n = Math.max(1, R.n + d);
    fillRecruit();
    return;
  }
  if (R.mode !== 'custom') {
    R.mode = 'custom';
    R.u = E.copyArmy(R.u);
  }
  var n = Math.max(0, (R.u[k] || 0) + d);
  if (n) R.u[k] = n;
  else delete R.u[k];
}
export function onRecruitClick(e: Event) {
  var b = (e.target as Element).closest('button');
  if (!b || b.disabled) return;
  var R = S.rec!,
    G = S.G,
    me = G.player!,
    F = G.factions[me]!;
  if (HOLD.skip) {
    HOLD.skip = false;
    if (b.getAttribute('data-hold')) return;
  }
  if (b.getAttribute('data-rhelp')) {
    R.help = b.getAttribute('data-rhelp') === '1' && !R.help;
    showRecruit();
    SFX.tick();
    return;
  }
  if (b.getAttribute('data-rmode')) {
    setMix(b.getAttribute('data-rmode')!);
    SFX.tick();
  } else if (b.getAttribute('data-hold')) recruitStep(b);
  else if (b.getAttribute('data-rmax')) {
    R.n = Math.max(1, maxMen(G, me, R.mode));
    fillRecruit();
  } else if (b.getAttribute('data-kmax')) {
    var k = b.getAttribute('data-kmax') as Kind;
    if (R.mode !== 'custom') setMix('custom');
    var n = (R.u[k] || 0) + maxKind(F, R.u, k);
    if (n) R.u[k] = n;
    SFX.tick();
  } else if (b.getAttribute('data-rclear')) setMix('custom');
  else if (b.getAttribute('data-act') === 'recclose') {
    ($('recruit') as HTMLDialogElement).close();
    return;
  } else if (b.getAttribute('data-act') === 'dorecruit') {
    var got: Army = {},
      p = G.provinces[R.at]!;
    E.KINDS.forEach(function (k) {
      if (R.u[k]) {
        var n = E.recruit(G, me, R.at, k, R.u[k]!);
        if (n) got[k] = n;
      }
    });
    ($('recruit') as HTMLDialogElement).close();
    S.msg = E.total(got)
      ? E.describe(got) + ' raised in ' + p.name + '. They defend at once and can march from next turn.'
      : 'Not enough gold.';
    if (E.total(got)) SFX.coin();
    renderAll();
    return;
  } else return;
  refreshRecruit();
}
// Holding − or + keeps counting: after a short pause, about twelve steps a second.
export const HOLD: { t: ReturnType<typeof setTimeout> | null; skip: boolean } = { t: null, skip: false };
export function holdStop() {
  if (HOLD.t) {
    clearTimeout(HOLD.t);
    clearInterval(HOLD.t);
    HOLD.t = null;
  }
}
export function holdStart(e: PointerEvent, step: (b: Element) => void, refresh: () => void) {
  var b = (e.target as Element).closest('button[data-hold]') as HTMLButtonElement | null;
  if (!b || b.disabled || e.button > 0) return;
  holdStop();
  HOLD.skip = false;
  HOLD.t = setTimeout(function () {
    HOLD.skip = true;
    step(b!);
    refresh();
    HOLD.t = setInterval(function () {
      step(b!);
      refresh();
    }, 80);
  }, 400);
}
export function onRecruitDown(e: PointerEvent) {
  holdStart(e, recruitStep, refreshRecruit);
}
export function onMoveDown(e: PointerEvent) {
  if (S.moveFrom != null && S.moveTo != null) holdStart(e, moveStep, refreshMove);
}
