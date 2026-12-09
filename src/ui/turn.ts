// Driving the game: watching the computer, new games and ending turns.
import type { FactionId } from '../engine/types.ts';
import { $, D, E, S } from './core.ts';
import { courtsFor, ponder } from './courts.ts';
import { showEvents } from './events.ts';
import { renderAll } from './frame.ts';
import { renderOrders } from './map/orders.ts';
import { popWars } from './news.ts';
import { recordResult } from './past.ts';
import { afterTurn, endOfTurn, startOfTurn } from './recorder.ts';
import { finishReplay, replayItems, replaySpeed, startReplay, stepReplay } from './replay.ts';
import { byDifficulty } from './rules.ts';
import { gameLabel, live, writeSave } from './saves.ts';
import { SFX } from './sound.ts';

const speed = () => +($('speed') as HTMLInputElement).value;

/** Whether the computer courts are still deciding the turn being ended (the End turn button says so). */
export let thinking = false;

let ticking = false;
export async function tick() {
  if (ticking) return; // the courts are still deciding the last tick's turn
  ticking = true;
  const G = S.G,
    n = speed() >= 200 ? 5 : 1,
    t0 = G.turn;
  try {
    for (let i = 0; i < n && !G.winner && G === S.G; i++) E.endTurn(G, await courtsFor(G, true));
  } finally {
    ticking = false;
  }
  if (G !== S.G) return; // a new game began meanwhile
  renderAll();
  popWars(G, t0);
}
export function start() {
  stop();
  S.running = true;
  $('playBtn').textContent = 'Pause';
  S.timer = setInterval(tick, Math.max(16, 1000 / speed()));
}
export function stop() {
  S.running = false;
  $('playBtn').textContent = 'Play';
  if (S.timer) clearInterval(S.timer);
  S.timer = null;
}

export function setMenu(open: boolean) {
  const b = document.querySelector('.bar')!,
    m = $('menuBtn');
  b.classList.toggle('menu-open', open);
  m.setAttribute('aria-expanded', String(open));
  // The menu never reaches past the bottom of the screen: it scrolls inside itself instead.
  if (open) $('tools').style.maxHeight = `${Math.max(120, window.innerHeight - Math.max(0, b.getBoundingClientRect().bottom) - 16)}px`;
}
export function foldMenuOnPhone() {
  if (window.innerWidth <= 760) setMenu(false);
}
export function resetUi(who: FactionId | '', screen: 'start' | 'game' = 'game') {
  setMenu(false);
  S.screen = screen;
  S.startHover = null;
  if (S.replay) clearTimeout(S.replay.timer!);
  S.replay = null;
  S.lastTurn = null;
  S.logMark = null;
  $('rpline').hidden = true;
  S.sel = null;
  S.moveFrom = S.moveTo = null;
  S.msg = '';
  S.report = null;
  S.dialog = null;
  S.logSeen = S.G.log.length;
  S.chron = 'major';
  $('watchControls').hidden = !!who;
  $('playControls').hidden = !who;
  $('tab-command').hidden = !who;
  $('tab-provinces').hidden = !who;
  $('tab-cards').hidden = !S.G.cards;
  S.tab = who ? 'command' : 'standings';
  $('pops').replaceChildren();
  if (S.G.pending) {
    S.before = E.size(S.G, who as FactionId);
    S.t0 = S.G.turn;
    S.retreatTo = null;
  } // a game saved mid-battle picks up at the battle card
  // Saved by Version 33 or earlier at a battle whose attackers had all fallen: the turn carries on past it.
  let B0: ReturnType<typeof E.pendingBattle> | undefined, n0: number;
  for (
    n0 = 0;
    S.G.pending &&
    n0 < 50 &&
    (B0 = E.pendingBattle(S.G)) &&
    !B0.attackers.some(function (a) {
      return a.men > 0 && S.G.factions[a.f]!.alive;
    });
    n0++
  )
    E.decide(S.G, B0!.where, null);
  if (S.G.pending && !E.pendingBattle(S.G)) E.endTurn(S.G); // nothing left to answer: finish the turn
  startOfTurn(S.G);
  if (who) ponder(S.G);
  renderAll();
}
/** The start screen: the board as a new game begins, nothing moving, and the courts to choose from beside it. */
export function openBoard() {
  stop();
  if (S.startFocus == null) S.startFocus = byDifficulty(D.factions)[0]![0]; // the easiest court
  S.G = E.newGame(D, { player: null, manual: false, cards: true, cardsAll: true });
  resetUi('', 'start');
}
/** Back to the start screen from a game. A game of yours still in play is saved first, so Continue picks it up. */
export function showStart() {
  if (S.screen === 'game' && live(S.G)) writeSave('auto', gameLabel(S.G));
  if (S.screen === 'game' && S.G.player) S.startFocus = S.G.player;
  $('banner').hidden = true;
  openBoard();
}
/** Starts a game as a court, or with nobody playing to watch the computer courts. */
export function newGame(who: FactionId | null, opts: { events?: boolean; leaders?: boolean } = {}) {
  stop();
  S.G = E.newGame(D, { player: who, manual: !!who, cards: true, cardsAll: true, ...opts });
  resetUi(who || '');
  if (!who) start();
}

/** Concedes the game: it ends here and goes into Past games as a surrender. A card offer still open is dropped. */
export function surrender() {
  const G = S.G;
  if (!G.player || G.winner || G.surrendered) return;
  finishReplay();
  G.surrendered = G.turn;
  G.offer = null;
  G.offerQueue = [];
  S.dialog = null;
  S.sel = null;
  S.moveFrom = S.moveTo = null;
  SFX.defeat();
  recordResult(G);
  writeSave('auto', gameLabel(G));
  renderAll();
}

export async function endTurn() {
  const G = S.G,
    me = G.player;
  if (thinking) return;
  if (S.replay) {
    finishReplay();
    return;
  } // the button reads Skip while the turn is played back
  if (!me || G.winner || G.surrendered || !G.factions[me]!.alive) return;
  if (G.pending || G.offer) {
    renderOrders();
    return;
  }
  SFX.seal();
  S.msg = '';
  S.moveFrom = S.moveTo = null;
  S.dialog = null;
  S.sel = null;
  S.before = E.size(G, me);
  S.t0 = G.turn;
  S.logMark = G.log.length ? G.log[G.log.length - 1] : 'start'; // everything logged after this belongs to the turn
  endOfTurn(G);
  thinking = true;
  renderAll();
  let courts: Awaited<ReturnType<typeof courtsFor>>;
  try {
    courts = await courtsFor(G);
  } finally {
    thinking = false;
  }
  if (G !== S.G) return; // a new game or a loaded one replaced this meanwhile
  E.endTurn(G, courts);
  S.retreatTo = null;
  playTurn();
}
// Plays back what has happened so far. Either the turn is complete, or it waits at a province of yours
// that is attacked and has a way out: the playback then stops at that battle for your answer.
export function playTurn() {
  const G = S.G,
    rp = S.replay,
    speed = replaySpeed();
  if (!G.pending) writeSave('auto', gameLabel(G));
  const items = (rp || speed > 0) && G.mid ? replayItems(G, S.t0!) : [];
  if (rp) {
    // The playback carries on from your battle with whatever it has not shown yet.
    const seen = rp.items.map(function (it) {
      return it.r || it.l;
    });
    items.forEach(function (it) {
      if (seen.indexOf(it.r || it.l) < 0) rp.items.push(it);
    });
    rp.wait = false;
    S.tab = 'chronicle';
    renderAll();
    stepReplay();
  } else if (items.length) startReplay(items, speed);
  else if (G.pending) {
    SFX.order();
    renderAll();
  } // nothing to play back first: the battle card at once
  else turnDone(false);
}
// Show the battles and sound the result. The war notices over the map are only for a turn that was not played back.
export function turnDone(replayed: boolean) {
  const G = S.G,
    me = G.player!, // only a player's turn is played through here
    before = S.before!,
    t0 = S.t0!;
  S.report = G.reports.filter(function (r) {
    return r.who.indexOf(me) >= 0;
  });
  const mark = S.logMark,
    i0 = mark && mark !== 'start' ? G.log.indexOf(mark) + 1 : 0;
  S.cards = G.log.slice(Math.max(0, i0)).filter(function (l) {
    return l.type === 'card' && l.turn === t0 && l.who[0] === me;
  });
  if (!S.report.length) S.report = null;
  if (S.tab !== 'chronicle') S.unseenNews = true;
  if (S.report) S.sel = null;
  if (S.sel != null && G.provinces[S.sel]!.owner !== me) S.sel = null;
  const after = E.size(G, me);
  SFX.turn();
  if (after > before) SFX.victory();
  else if (
    after < before ||
    (S.report &&
      S.report.some(function (r) {
        return r.winner !== me;
      }))
  )
    SFX.defeat();
  if (G.winner === me) SFX.victory();
  afterTurn(G);
  startOfTurn(G);
  ponder(G);
  renderAll();
  if (!replayed) popWars(G, t0);
  if (G.offer && !G.winner) SFX.victory(); // a choice of cards waits in the map card
  if (me && showEvents(G, me)) SFX.defeat();
}
