// @ts-nocheck: typed as each part moves to Preact
// Driving the game: watching the computer, new games and ending turns.
import { cardBadge, heldText, RARITY_NAME } from './cards.ts';
import { $, D, E, S } from './core.ts';
import { showEvents } from './events.ts';
import { esc } from './format.ts';
import { renderAll } from './frame.ts';
import { renderOrders } from './map/orders.ts';
import { focusOn, fullW, setView } from './map/zoom.ts';
import { popWars } from './news.ts';
import { leaderOf } from './recruit.ts';
import { finishReplay, replayItems, replaySpeed, startReplay, stepReplay } from './replay.ts';
import { gameLabel, writeSave } from './saves.ts';
import { SFX } from './sound.ts';

export function tick() {
  var G = S.G,
    n = +$('speed').value >= 200 ? 5 : 1,
    t0 = G.turn;
  for (var i = 0; i < n && !G.winner; i++) E.endTurn(G);
  renderAll();
  popWars(G, t0);
}
export function start() {
  stop();
  S.running = true;
  $('playBtn').textContent = 'Pause';
  S.timer = setInterval(tick, Math.max(16, 1000 / +$('speed').value));
}
export function stop() {
  S.running = false;
  $('playBtn').textContent = 'Play';
  if (S.timer) clearInterval(S.timer);
  S.timer = null;
}

export function setMenu(open) {
  var b = document.querySelector('.bar'),
    m = $('menuBtn');
  b.classList.toggle('menu-open', open);
  m.setAttribute('aria-expanded', String(open));
  m.textContent = open ? 'Close' : 'Menu';
  // The menu never reaches past the bottom of the screen: it scrolls inside itself instead.
  if (open) $('tools').style.maxHeight = Math.max(120, window.innerHeight - Math.max(0, b.getBoundingClientRect().bottom) - 16) + 'px';
}
export function foldMenuOnPhone() {
  if (window.innerWidth <= 760) setMenu(false);
}
export function resetUi(who) {
  setMenu(!who && window.innerWidth > 760); // on a phone the menu stays folded until asked
  if (S.replay) clearTimeout(S.replay.timer);
  S.replay = null;
  S.lastTurn = null;
  S.logMark = null;
  $('rpline').hidden = true;
  S.sel = null;
  S.moveFrom = S.moveTo = null;
  S.msg = '';
  S.report = null;
  S.dialog = null;
  S.watchHint = false;
  S.logSeen = S.G.log.length;
  S.chron = 'major';
  $('watchControls').hidden = !!who;
  $('playControls').hidden = !who;
  $('tab-command').hidden = !who;
  $('tab-provinces').hidden = !who;
  $('tab-cards').hidden = !S.G.cards;
  S.tab = who ? 'command' : 'standings';
  $('pops').innerHTML = '';
  if (S.G.pending) {
    S.before = E.size(S.G, who);
    S.t0 = S.G.turn;
    S.retreatTo = null;
  } // a game saved mid-battle picks up at the battle card
  // Saved by Version 33 or earlier at a battle whose attackers had all fallen: the turn carries on past it.
  for (
    var B0, n0 = 0;
    S.G.pending &&
    n0 < 50 &&
    (B0 = E.pendingBattle(S.G)) &&
    !B0.attackers.some(function (a) {
      return a.men > 0 && S.G.factions[a.f].alive;
    });
    n0++
  )
    E.decide(S.G, B0.where, null);
  if (S.G.pending && !E.pendingBattle(S.G)) E.endTurn(S.G); // nothing left to answer: finish the turn
  if (who) focusOn(who);
  else setView(0, 0, fullW());
  $('zoomHome').hidden = !who;
  renderAll();
}
export function newGame() {
  stop();
  var who = $('who').value || null;
  var diff = $('diff').value,
    style = $('style').value;
  try {
    localStorage.setItem('edf-level', diff);
    localStorage.setItem('edf-style', style);
  } catch (e) {}
  S.G = E.newGame(D, { player: who, difficulty: diff, style: style, manual: !!who, cards: true, cardsAll: true });
  resetUi(who);
  if (!who) start();
}

export function endTurn() {
  var G = S.G,
    me = G.player;
  if (S.replay) {
    finishReplay();
    return;
  } // the button reads Skip while the turn is played back
  if (!me || G.winner || G.surrendered || !G.factions[me].alive) return;
  if (G.pending || G.offer) {
    renderOrders();
    return;
  }
  G.proposals = [];
  S.msg = '';
  S.moveFrom = S.moveTo = null;
  S.dialog = null;
  S.sel = null;
  S.before = E.size(G, me);
  S.t0 = G.turn;
  S.logMark = G.log.length ? G.log[G.log.length - 1] : 'start'; // everything logged after this belongs to the turn
  E.endTurn(G);
  S.retreatTo = null;
  playTurn();
}
// Plays back what has happened so far. Either the turn is complete, or it waits at a province of yours
// that is attacked and has a way out: the playback then stops at that battle for your answer.
export function playTurn() {
  var G = S.G,
    rp = S.replay,
    speed = replaySpeed();
  if (!G.pending) writeSave('auto', gameLabel(G));
  var items = (rp || speed > 0) && G.mid ? replayItems(G, S.t0) : [];
  if (rp) {
    // The playback carries on from your battle with whatever it has not shown yet.
    var seen = rp.items.map(function (it) {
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
export function turnDone(replayed) {
  var G = S.G,
    me = G.player,
    before = S.before,
    t0 = S.t0;
  S.report = G.reports.filter(function (r) {
    return r.who.indexOf(me) >= 0;
  });
  var i0 = S.logMark && S.logMark !== 'start' ? G.log.indexOf(S.logMark) + 1 : 0;
  S.cards = G.log.slice(Math.max(0, i0)).filter(function (l) {
    return l.type === 'card' && l.turn === t0 && l.who[0] === me;
  });
  if (!S.report.length) S.report = null;
  if (S.report) S.sel = null;
  if (S.sel != null && G.provinces[S.sel].owner !== me) S.sel = null;
  var after = E.size(G, me);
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
  if (!G.victoryDeclined && G.factions[me].alive && E.dominance(G, me).met) {
    S.dialog = 'victory';
    SFX.victory();
  }
  renderAll();
  if (!replayed) popWars(G, t0);
  if (G.offer && !G.winner) SFX.victory(); // a choice of cards waits in the map card
  if (me && showEvents(G, me)) SFX.defeat();
}
// The cards your leader won this turn, shown in a dialog once the turn is over.
export function showWonCards(G, me, t0) {
  var won = (G.factions[me].hand || []).filter(function (c) {
    return c.won && c.turn === t0;
  });
  if (!won.length || G.winner) return;
  $('cardwinTitle').textContent = won.length > 1 ? won.length + ' fortune cards' : 'Fortune card';
  var h = '';
  won.forEach(function (c) {
    var did = c.text ? c.text.replace(/\btheir\b/g, 'your') : heldText(G, me, c);
    h +=
      '<div class="wincard r-' +
      c.rarity +
      '">' +
      cardBadge(c.type, c.rarity, false, null, true) +
      '<span class="rname">' +
      RARITY_NAME[c.rarity] +
      '</span><span class="cname">' +
      esc(E.CARD_NAMES[c.type]) +
      '</span>' +
      '<p>' +
      esc(did.charAt(0).toUpperCase() + did.slice(1)) +
      '.</p>' +
      (c.type === 'guard' ? '<p><small>' + esc(heldText(G, me, c)) + '.</small></p>' : '') +
      '<p><small>' +
      esc(leaderOf(G, me)) +
      '’s victory at ' +
      esc(c.won) +
      '</small></p></div>';
  });
  $('cardwinBody').innerHTML =
    h +
    '<div class="action" style="justify-content:center;margin-top:14px"><button class="primary" id="cardwinOk">' +
    (won.length > 1 ? 'Take them' : 'Take it') +
    '</button></div>';
  $('cardwinOk').onclick = function () {
    $('cardwin').close();
  };
  var d = $('cardwin');
  if (d.open) d.close();
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.victory();
}
