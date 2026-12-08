// The Provinces held chart in the Standings tab (drawn by components/Chart.tsx) and its hover.
import { h, render } from 'preact';
import { type ChartData, ChartLines, ChartTip, chartData } from './components/Chart.tsx';
import { $, S } from './core.ts';

export { gateWords } from './components/Chart.tsx';

/**
 * The chart as last drawn, and the turn under the cross-hair: a hover redraws the same chart with the cross-hair
 * there, leaving the chart hides it where it is, and a redraw for a new turn starts without one.
 */
let drawn: ChartData | null = null,
  cross: number | null = null;
const draw = (show: boolean) => render(h(ChartLines, { d: drawn!, cross, show }), $('chart'));

/** Draws the chart into the Standings tab's svg, to the size it is laid out at; nothing while another tab is open. */
export function renderChart() {
  const svg = $('chart');
  if (!svg) {
    drawn = null;
    return;
  }
  const W = svg.clientWidth || 300,
    H = svg.clientHeight || 160;
  drawn = chartData(S.G, W, S.hoverF, H);
  svg.setAttribute('viewBox', `0 0 ${W} ${drawn.H}`);
  cross = null;
  draw(false);
  $('ctip').hidden = true;
}

export function onChartMove(e: PointerEvent) {
  const G = S.G,
    svg = $('chart');
  if (!drawn || !svg) return;
  const { m, W, maxT } = drawn,
    px = e.clientX - svg.getBoundingClientRect().left;
  const t = Math.round(((px - m.l) / (W - m.l - m.r)) * maxT);
  const at = G.history.filter((q) => q.turn <= t).pop();
  if (!at) return;
  cross = at.turn;
  draw(true);
  const tip = $('ctip');
  render(h(ChartTip, { G, h: at }), tip);
  tip.hidden = false;
  const pbox = (svg.parentNode as Element).getBoundingClientRect();
  let left = e.clientX - pbox.left + 14;
  if (left + 190 > pbox.width) left -= 210;
  tip.style.left = `${left}px`;
  // The chart sits low in the pane: a tip taller than it rises over the table rather than running off the bottom.
  tip.style.top = `${Math.min(10, pbox.height - tip.offsetHeight)}px`;
}

/** The pointer has left the chart: the tip and the cross-hair go. */
export function onChartLeave() {
  if (!$('chart')) return;
  $('ctip').hidden = true;
  if (drawn) draw(false);
}
