// Drawing the whole page: the tabs, the pane, the map and the header.
import { type ComponentType, h, render } from 'preact';
import { renderChart } from './chart.ts';
import { Treasury } from './components/News.tsx';
import { $, E, S } from './core.ts';
import { year } from './format.ts';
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
  render(h(Tab, {}), pane);
  pane.scrollTop = S.replay && S.tab === 'chronicle' ? pane.scrollHeight : st; // the newest line of the replay stays in view
  for (const t of TABS) $(`tab-${t}`).setAttribute('aria-selected', String(S.tab === t));
}
export function renderAll() {
  const G = S.G,
    me = G.player,
    rp = S.replay,
    shown = rp ? rp.t0 : G.turn; // while the turn is played back, the header stays on the turn being shown
  $('turnNo').textContent = String(shown);
  $('year').textContent = `· AD ${year(shown)}`;
  if (me && !rp) render(h(Treasury, { G, me }), $('treasury'));
  $('endTurnBtn').textContent = rp && !rp.wait ? 'Skip' : G.pending ? 'To the battle' : 'End turn';
  $('soundBtn').textContent = SFX.on() ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', String(SFX.on()));
  renderMap();
  renderPane();
  renderOrders();
  if (rp) return; // the result waits until the turn has been played back
  renderNews();
  renderChart();
  const alive = !!me && G.factions[me]!.alive;
  if (me && !G.recorded && (G.winner || G.surrendered || !alive)) {
    recordResult(G);
    writeSave('auto', gameLabel(G));
  }
  const surrender = $('surrenderBtn') as HTMLButtonElement,
    surrender2 = $('surrender2') as HTMLButtonElement;
  surrender.disabled = !me || !!G.winner || !!G.surrendered || !alive;
  surrender2.disabled = surrender.disabled;
  surrender2.hidden = !me;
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
      ? `Victory claimed in turn ${G.turn} (AD ${year(G.turn)}) with ${E.size(G, G.winner)} provinces. No rival could match them.`
      : `Total domination in turn ${G.turn} (AD ${year(G.turn)}).`;
    stop();
  } else $('banner').hidden = true;
}
