// The Standings tab: every court ranked by income, and the ones their neighbours fear.
import type { FactionId, GameState } from '../../engine/types.ts';
import { Qm } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { shade } from '../format.ts';

/** How the player stands with f, when it is more than plain peace. */
export function relOf(G: GameState, me: FactionId | null, f: FactionId): 'war' | 'ally' | 'truce' | null {
  if (!me || f === me) return null;
  if (E.atWar(G, me, f)) return 'war';
  if (E.allied(G, me, f)) return 'ally';
  return G.truces[me < f ? `${me}|${f}` : `${f}|${me}`] ? 'truce' : null;
}
const REL_NAME = { war: 'War', ally: 'Ally', truce: 'Truce' };

/** War, Ally or Truce: how the player stands with f. */
export function RelChip({ G, me, f }: { G: GameState; me: FactionId | null; f: FactionId }) {
  const r = relOf(G, me, f);
  return r ? <span class={`chip ${r}`}>{REL_NAME[r]}</span> : null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export function Standings() {
  const G = S.G,
    me = G.player;
  // Ranked by income, the measure behind hegemon and victory.
  const inc: Record<FactionId, number> = {};
  for (const f of G.order) inc[f] = E.income(G, f);
  const fs = G.order.slice().sort((a, b) => inc[b]! - inc[a]! || E.size(G, b) - E.size(G, a));
  const scale = Math.max(1, inc[fs[0]!]!);
  const lead = fs.find((f) => G.factions[f]!.alive),
    dom = lead ? E.dominance(G, lead) : null,
    bar = E.victoryBar(G);
  const pct = (x: number) => Math.round(x * 100);
  return (
    <div class="pane-fill">
      <div class="eyebrow">Ranked by income</div>
      <table class="stand">
        <thead>
          <tr>
            <th>Faction</th>
            <th>Income</th>
            <th>Prov.</th>
            <th>Army</th>
            <th>Qual.</th>
          </tr>
        </thead>
        <tbody>
          {fs.map((f) => {
            const F = G.factions[f]!;
            const wars = E.enemies(G, f).length,
              al = E.allies(G, f).length;
            const note = F.alive
              ? `${wars ? plural(wars, 'war', 'wars') : 'at peace'}${al ? ` · ${plural(al, 'ally', 'allies')}` : ''}`
              : 'destroyed';
            return (
              <tr class={(F.alive ? '' : 'dead') + (f === me ? ' me' : '')} data-f={f}>
                <td>
                  <div class="fname stand-name">
                    <span class="sw" style={{ background: shade(F.color) }} />
                    <span class="stand-who">
                      {F.name}
                      {f === me ? ' (you)' : ''}
                    </span>
                    {F.alive && me && f !== me ? <RelChip G={G} me={me} f={f} /> : null}
                    <span class="relline stand-note">{note}</span>
                  </div>
                  <div class="stand-bar" style={{ width: `${(inc[f]! / scale) * 100}%`, background: shade(F.color) }} />
                </td>
                <td>{Math.round(inc[f]!)}</td>
                <td>{E.size(G, f)}</td>
                <td>{E.totalMen(G, f)}</td>
                <td>{F.tech}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {lead ? (
        <p class="hint stand-feared">
          <span class="stand-label">
            Leading
            <Qm
              tip={`A court wins outright once it earns ${pct(bar.share)}% of Europe’s income and ${bar.ratio}× as much as the next court.`}
            />
          </span>{' '}
          <b style={{ color: 'var(--ink)' }}>{G.factions[lead]!.name}</b>, {pct(dom!.share)}% of Europe’s income and {dom!.ratio.toFixed(1)}
          × the next court.
        </p>
      ) : null}
      <div class="stand-chart-head">
        <span class="eyebrow">Provinces held</span>
        <Qm tip="Hover or tap the chart to read any turn. Hover a court in the table to trace its line. The reading shows how close the top earner is to dominating Europe." />
      </div>
      <div class="stand-chart-box">
        <svg id="chart" class="stand-chart" preserveAspectRatio="none" />
        <div class="ctip" id="ctip" hidden />
      </div>
    </div>
  );
}
