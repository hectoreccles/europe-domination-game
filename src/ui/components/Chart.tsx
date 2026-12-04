// The Provinces held chart under the map, and the tip that reads one turn of it.
import type { FactionId, GameState, HistoryEntry } from '../../engine/types.ts';
import { E, R } from '../core.ts';
import { year } from '../format.ts';

/** The chart as drawn: its size and scale, and one line per court. Kept so a hover redraws the same chart. */
export interface ChartData {
  W: number;
  H: number;
  m: { l: number; r: number; t: number; b: number };
  maxT: number;
  maxY: number;
  series: { f: FactionId; color: string; points: string; dim: boolean; bold: boolean }[];
}

/** Works out the chart for the history so far, `W` wide, with `hoverF`'s line picked out. */
export function chartData(G: GameState, W: number, hoverF: FactionId | null): ChartData {
  const H = 180,
    m = { l: 30, r: 10, t: 8, b: 22 };
  const hist = G.history,
    maxT = Math.max(20, hist[hist.length - 1]!.turn);
  let maxY = 10;
  for (const h of hist) for (const f of G.order) maxY = Math.max(maxY, h.sizes[f]!);
  maxY = Math.ceil(maxY / 10) * 10;
  const d: ChartData = { W, H, m, maxT, maxY, series: [] };
  const stride = Math.max(1, Math.floor(hist.length / 400)),
    pt = (h: HistoryEntry, f: FactionId) => `${chartX(d, h.turn).toFixed(1)},${chartY(d, h.sizes[f]!).toFixed(1)}`;
  for (const f of G.order) {
    const pts: string[] = [];
    for (let i = 0; i < hist.length; i += stride) pts.push(pt(hist[i]!, f));
    pts.push(pt(hist[hist.length - 1]!, f));
    d.series.push({ f, color: G.factions[f]!.color, points: pts.join(' '), dim: !!hoverF && hoverF !== f, bold: hoverF === f });
  }
  return d;
}
export const chartX = (d: ChartData, t: number) => d.m.l + ((d.W - d.m.l - d.m.r) * t) / d.maxT;
const chartY = (d: ChartData, v: number) => d.m.t + (d.H - d.m.t - d.m.b) * (1 - v / d.maxY);

/** The chart's contents (it is drawn into the page's own svg), with the cross-hair at turn `cross` if given, shown or not. */
export function ChartLines({ d, cross, show }: { d: ChartData; cross: number | null; show: boolean }) {
  const { W, H, m, maxT, maxY } = d;
  const grid = [];
  for (let v = 0; v <= maxY; v += maxY / 5)
    grid.push(
      <>
        <line class="grid" x1={m.l} x2={W - m.r} y1={chartY(d, v)} y2={chartY(d, v)} />
        <text x={m.l - 6} y={chartY(d, v) + 4} text-anchor="end">
          {v}
        </text>
      </>,
    );
  const step = maxT > 200 ? 50 : maxT > 80 ? 20 : 10,
    turns = [];
  for (let t = 0; t <= maxT; t += step)
    turns.push(
      <text x={chartX(d, t)} y={H - 6} text-anchor="middle">
        {t ? `T${t}` : 'Start'}
      </text>,
    );
  const x = cross == null ? undefined : chartX(d, cross);
  return (
    <>
      {grid}
      {turns}
      {d.series.map((s) => (
        <polyline
          class={`series${s.dim ? ' dim' : ''}`}
          stroke={s.color}
          points={s.points}
          style={s.bold ? 'stroke-width:3.5' : undefined}
        />
      ))}
      <line class="cross" id="cross" x1={x} x2={x} y1={m.t} y2={H - m.b} visibility={show ? 'visible' : 'hidden'} />
      <rect id="chartHit" x={m.l} y={0} width={W - m.l - m.r} height={H} fill="transparent" />
    </>
  );
}

/** How the rules name the balance-of-power gate: the top earner (gate 1) or a lead of N times the next earner. */
export function gateWords(C: { balanceRatio: number }, top: string, lead: string) {
  return C.balanceRatio > 1 ? lead.replace('N', String(C.balanceRatio)) : top;
}

/** How close the top earner was to becoming hegemon at a point in the history. */
function HegTip({ G, h }: { G: GameState; h: HistoryEntry }) {
  if (G.difficulty === 'easy' || !h.topEarner || !G.factions[h.topEarner]) return null;
  const C = E.CFG;
  return (
    <>
      <div class="hgt hint" style="display:block;max-width:190px">
        Top earner {G.factions[h.topEarner]!.name}: {Math.round(h.topShare * 100)}% of income
        {h.topRatio != null ? `, ${Math.min(h.topRatio, 9.99).toFixed(2)}× the next` : ''}. Pressure builds from{' '}
        {Math.round(C.balanceLow * 100)}% to {Math.round(C.balanceHigh * 100)}%{gateWords(C, ' on the top earner.', ', at N× or more.')}
        {h.alarm ? ` It stood at ${Math.round(h.alarm * 50)}% of full force.` : ''}
      </div>
      {h.hegemon ? (
        <div>
          <b>Hegemon: {G.factions[h.hegemon]!.name}</b>
        </div>
      ) : null}
    </>
  );
}

/** One turn of the chart: the provinces each court held, biggest first, and the rebels. */
export function ChartTip({ G, h }: { G: GameState; h: HistoryEntry }) {
  const rows = G.order.filter((f) => h.sizes[f]! > 0).sort((a, b) => h.sizes[b]! - h.sizes[a]!);
  return (
    <>
      <div>
        <b>Turn {h.turn}</b>
        <span class="hint">{year(h.turn)}</span>
      </div>
      {rows.map((f) => (
        <div>
          <span class="n">
            <span class="sw" style={`background:${G.factions[f]!.color}`} />
            {G.factions[f]!.name}
          </span>
          <span class="num">{h.sizes[f]}</span>
        </div>
      ))}
      <div>
        <span class="n hint">Rebels</span>
        <span class="num">{h.sizes[R]}</span>
      </div>
      <HegTip G={G} h={h} />
    </>
  );
}
