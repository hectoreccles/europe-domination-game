// @ts-nocheck: typed as each part moves to Preact
// Drawing the whole page: the tabs, the pane, the map and the header.
import { type ComponentType, h, render } from 'preact';
import { renderChart } from './chart.ts';
import { $, E, S } from './core.ts';
import { esc, sw, year } from './format.ts';
import { renderMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { renderNews } from './news.ts';
import { Cards } from './panes/Cards.tsx';
import { Chronicle } from './panes/Chronicle.tsx';
import { Command } from './panes/Command.tsx';
import { Diplomacy } from './panes/Diplomacy.tsx';
import { Provinces } from './panes/Provinces.tsx';
import { Standings } from './panes/Standings.tsx';
import { recordResult } from './past.ts';
import { gameLabel, writeSave } from './saves.ts';
import { SFX } from './sound.ts';
import { stop } from './turn.ts';

export const TABS = ['command', 'provinces', 'cards', 'standings', 'chronicle', 'diplomacy'];
// Tabs drawn by Preact components; the others are still HTML strings until they are ported.
const PANES: Record<string, ComponentType> = {
  standings: Standings,
  chronicle: Chronicle,
  provinces: Provinces,
  diplomacy: Diplomacy,
  command: Command,
  cards: Cards,
};
let paneByPreact = false;
export function renderPane() {
  var G = S.G,
    html = null,
    C = null;
  if (S.tab === 'command' && G.player) C = PANES.command;
  else if (S.tab === 'provinces' && G.player) C = PANES.provinces;
  else if (S.tab === 'chronicle') C = PANES.chronicle;
  else if (S.tab === 'cards' && G.cards) C = PANES.cards;
  else if (S.tab === 'diplomacy') C = PANES.diplomacy;
  else C = PANES.standings;
  var pane = $('pane'),
    st = pane.scrollTop;
  if (C) {
    if (!paneByPreact) pane.textContent = '';
    paneByPreact = true;
    render(h(C, {}), pane);
  } else {
    if (paneByPreact) render(null, pane);
    paneByPreact = false;
    pane.innerHTML = html;
  }
  pane.scrollTop = S.replay && S.tab === 'chronicle' ? pane.scrollHeight : st; // the newest line of the replay stays in view
  TABS.forEach(function (t) {
    $('tab-' + t).setAttribute('aria-selected', String(S.tab === t));
  });
}
export function renderAll() {
  var G = S.G,
    rp = S.replay;
  $('turnNo').textContent = rp ? rp.t0 : G.turn;
  $('year').textContent = '· AD ' + year(rp ? rp.t0 : G.turn);
  if (G.player && !rp) {
    var F = G.factions[G.player],
      net = E.income(G, G.player) - E.upkeep(G, G.player) - E.hoardLoss(F.gold);
    $('treasury').innerHTML =
      '<span class="coin" aria-hidden="true"></span><b>' +
      Math.floor(F.gold) +
      '</b> gold <span class="hint">' +
      (net >= 0 ? '+' : '−') +
      Math.abs(net).toFixed(0) +
      '/turn</span> · ' +
      sw(G.player) +
      '<span class="tname">' +
      esc(F.name) +
      ' · </span>' +
      E.size(G, G.player) +
      '<span class="tprov"> provinces</span><span class="mobileonly">&nbsp;prov.</span>';
  }
  $('endTurnBtn').textContent = rp && !rp.wait ? 'Skip' : G.pending ? 'To the battle' : 'End turn';
  $('soundBtn').textContent = SFX.on() ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', String(SFX.on()));
  if (rp) {
    renderMap();
    renderPane();
    renderOrders();
    return;
  } // the result waits until the turn has been played back
  renderMap();
  renderPane();
  renderOrders();
  renderNews();
  renderChart();
  if (G.player && !G.recorded && (G.winner || G.surrendered || !G.factions[G.player].alive)) {
    recordResult(G);
    writeSave('auto', gameLabel(G));
  }
  $('surrenderBtn').disabled = !G.player || !!G.winner || !!G.surrendered || !G.factions[G.player].alive;
  $('surrender2').disabled = $('surrenderBtn').disabled;
  $('surrender2').hidden = !G.player;
  if (G.surrendered && !G.winner) {
    $('banner').hidden = false;
    $('bannerTitle').textContent = G.factions[G.player].name + ' surrendered';
    $('bannerText').textContent =
      'Turn ' +
      G.surrendered +
      ' (AD ' +
      year(G.surrendered) +
      '), holding ' +
      E.size(G, G.player) +
      ' provinces. The game is in Past games.';
    stop();
  } else if (G.winner) {
    $('banner').hidden = false;
    $('bannerTitle').textContent = G.factions[G.winner].name + ' rule Europe';
    $('bannerText').textContent = G.earlyWin
      ? 'Victory claimed in turn ' +
        G.turn +
        ' (AD ' +
        year(G.turn) +
        ') with ' +
        E.size(G, G.winner) +
        ' provinces. No rival could match them.'
      : 'Total domination in turn ' + G.turn + ' (AD ' + year(G.turn) + ').';
    stop();
  } else $('banner').hidden = true;
}
