// Drawing the whole page: the tabs, the pane, the map and the header.
import { type ComponentType, h, render } from 'preact';
import type { FactionId, GameState } from '../engine/types.ts';
import { renderChart } from './chart.ts';
import { Treasury } from './components/News.tsx';
import { StartPanel } from './components/StartPanel.tsx';
import { $, E, S } from './core.ts';
import { year } from './format.ts';
import { renderMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { Cards } from './panes/Cards.tsx';
import { Chronicle } from './panes/Chronicle.tsx';
import { Command } from './panes/Command.tsx';
import { Diplomacy } from './panes/Diplomacy.tsx';
import { Provinces } from './panes/Provinces.tsx';
import { Standings } from './panes/Standings.tsx';
import { recordResult } from './past.ts';
import { gameLabel, writeSave } from './saves.ts';
import { SFX } from './sound.ts';
import { stop, thinking } from './turn.ts';

export const TABS = ['command', 'provinces', 'cards', 'standings', 'chronicle', 'diplomacy'];
export function renderPane() {
  const G = S.G;
  let Tab: ComponentType = Standings;
  if (S.tab === 'command' && G.player) Tab = Command;
  else if (S.tab === 'provinces' && G.player) Tab = Provinces;
  else if (S.tab === 'chronicle') Tab = Chronicle;
  else if (S.tab === 'cards' && G.cards) Tab = Cards;
  else if (S.tab === 'diplomacy') Tab = Diplomacy;
  const pane = $('pane'),
    st = pane.scrollTop;
  if (Tab === Chronicle) S.unseenNews = false;
  render(h(Tab, {}), pane);
  pane.scrollTop = st;
  // The newest line of the replay stays in view; the Chronicle's log scrolls in a box of its own.
  const log = $('chronlog');
  if (S.replay && log) log.scrollTop = log.scrollHeight;
  if (Tab === Standings) renderChart();
  for (const t of TABS) $(`tab-${t}`).setAttribute('aria-selected', String(S.tab === t));
  $('tab-chronicle').classList.toggle('dot', !!S.unseenNews);
}
/** The header's gold, explained: where the turn's net comes from. */
function treasuryTip(G: GameState, me: FactionId) {
  const inc = E.income(G, me),
    up = E.upkeep(G, me),
    waste = E.hoardLoss(G.factions[me]!.gold);
  return `Income after tax +${inc.toFixed(0)}, army upkeep −${up.toFixed(0)}${waste > 0 ? `, waste on hoarded gold −${waste.toFixed(0)}` : ''}. The Command tab has the rest.`;
}
export function renderAll() {
  const G = S.G,
    me = G.player,
    rp = S.replay,
    shown = rp ? rp.t0 : G.turn; // while the turn is played back, the header stays on the turn being shown
  document.body.dataset.screen = S.screen;
  $('soundBtn').setAttribute('aria-checked', String(SFX.on()));
  if (S.screen === 'start') {
    // The start screen: the board as a game begins, and the courts to choose from in place of the side panel.
    render(h(StartPanel, {}), $('start'));
    renderMap();
    $('banner').hidden = true;
    // Nothing from the game left on the board (a card offer, a battle…): it is saved, and comes back on Continue.
    $('orders').hidden = true;
    return;
  }
  render(null, $('start'));
  $('turnNo').textContent = String(shown);
  $('year').textContent = `· AD ${year(shown)}`;
  if (me && !rp) {
    render(h(Treasury, { G, me }), $('treasury'));
    $('treasury').setAttribute('data-tip', treasuryTip(G, me));
  }
  $('endTurnBtn').textContent = thinking ? 'The courts deliberate…' : rp && !rp.wait ? 'Skip' : G.pending ? 'To the battle' : 'End turn';
  ($('endTurnBtn') as HTMLButtonElement).disabled = thinking;
  renderMap();
  renderPane();
  renderOrders();
  if (rp) return; // the result waits until the turn has been played back
  const alive = !!me && G.factions[me]!.alive;
  if (me && !G.recorded && (G.winner || G.surrendered || !alive)) {
    recordResult(G);
    writeSave('auto', gameLabel(G));
  }
  const surrender = $('surrender2') as HTMLButtonElement;
  surrender.disabled = !me || !!G.winner || !!G.surrendered || !alive;
  $('surrender2').closest<HTMLElement>('.menu-sec')!.hidden = !me; // watching the computer: nothing to surrender
  if (G.surrendered && !G.winner) {
    $('banner').hidden = false;
    $('bannerTitle').textContent = `${G.factions[me!]!.name} surrendered`;
    $('bannerText').textContent =
      `Turn ${G.surrendered} (AD ${year(G.surrendered as number)}), holding ${E.size(G, me!)} provinces. The game is in Past games.`;
    stop();
  } else if (G.winner) {
    $('banner').hidden = false;
    $('bannerTitle').textContent = `${G.factions[G.winner]!.name} rule Europe`;
    $('bannerText').textContent = G.earlyWin
      ? `Europe dominated in turn ${G.turn} (AD ${year(G.turn)}) with ${E.size(G, G.winner)} provinces. No rival could match them.`
      : `Total domination in turn ${G.turn} (AD ${year(G.turn)}).`;
    stop();
  } else $('banner').hidden = true;
}
