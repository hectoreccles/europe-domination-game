// The Standings tab: every court ranked by income, and the ones their neighbours fear.
import type { FactionId, GameState } from '../../engine/types.ts';
import { Qm } from '../components/common.tsx';
import { E, S } from '../core.ts';

/** War, Ally or Truce: how the player stands with f. */
export function RelChip({ G, me, f }: { G: GameState; me: FactionId | null; f: FactionId }) {
  if (!me || f === me) return null;
  if (E.atWar(G, me, f)) return <span class="chip war">War</span>;
  if (E.allied(G, me, f)) return <span class="chip ally">Ally</span>;
  const k = me < f ? `${me}|${f}` : `${f}|${me}`;
  if (G.truces[k]) return <span class="chip truce">Truce</span>;
  return null;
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
  const th = G.threat || {};
  const feared = G.order.filter((f) => G.factions[f]!.alive && th[f]! > 3).sort((a, b) => th[b]! - th[a]!);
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
                    <span class="sw" style={{ background: F.color }} />
                    <span class="stand-who">
                      {F.name}
                      {f === me ? ' (you)' : ''}
                    </span>
                    {F.alive && me && f !== me ? <RelChip G={G} me={me} f={f} /> : null}
                    <span class="relline stand-note">{note}</span>
                  </div>
                  <div class="stand-bar" style={{ width: `${(inc[f]! / scale) * 100}%`, background: F.color }} />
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
      <p class="hint stand-feared">
        <span class="stand-label">
          Feared
          <Qm tip="Fast or large empires sour relations with their neighbours, who then ally and declare coalition wars." />
        </span>{' '}
        {feared.length
          ? feared.map((f, i) => (
              <>
                {i ? ', ' : ''}
                <b style={{ color: 'var(--ink)' }}>{G.factions[f]!.name}</b> ({th[f]!.toFixed(0)})
              </>
            ))
          : 'Nobody yet.'}
      </p>
      <div class="stand-chart-head">
        <span class="eyebrow">Provinces held</span>
        <Qm tip="Hover or tap the chart to read any turn. Hover a court in the table to trace its line. Above Easy, the reading shows how close the top earner is to becoming hegemon." />
      </div>
      <div class="stand-chart-box">
        <svg id="chart" class="stand-chart" preserveAspectRatio="none" />
        <div class="ctip" id="ctip" hidden />
      </div>
    </div>
  );
}
