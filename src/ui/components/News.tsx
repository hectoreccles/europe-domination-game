// The news under the map, the war notices flashed over it, and the treasury in the header.
import type { FactionId, GameState, LogEntry } from '../../engine/types.ts';
import { E, R } from '../core.ts';
import { dots } from '../format.ts';
import { otherCard } from '../panes/Chronicle.tsx';
import { Painted, Sw } from './common.tsx';

/** The kinds of log entry that make the news: wars, treaties and battles between powers, and events. */
export const NEWS: Record<string, 1> = {
  event: 1,
  event2: 1,
  card: 1,
  war: 1,
  coalition: 1,
  betrayal: 1,
  peace: 1,
  alliance: 1,
  fall: 1,
  victory: 1,
  capture: 1,
  repulse: 1,
  clash: 1,
};
const BATTLE = ['capture', 'repulse', 'clash'];
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Every war, treaty and battle between powers in the turn just played. */
export function News({ G }: { G: GameState }) {
  const me = G.player;
  const last = G.history.length > 1 ? G.history[G.history.length - 1]!.turn : null;
  if (last == null)
    return (
      <>
        <div class="head">
          <h2>Last turn in Europe</h2>
        </div>
        <p class="hint" style="margin:0">
          Nothing yet.
        </p>
      </>
    );
  const diplo: LogEntry[] = [],
    battles: LogEntry[] = [];
  for (const l of G.log) {
    if ((l.turn !== last && !((l.type === 'event' || l.type === 'event2') && l.turn === G.turn)) || !NEWS[l.type] || otherCard(G, l))
      continue;
    if (l.who.indexOf(R) >= 0) continue; // fights with rebels are routine
    (BATTLE.indexOf(l.type) >= 0 ? battles : diplo).push(l);
  }
  const items = diplo.concat(battles),
    shown = items.slice(0, 14);
  return (
    <>
      <div class="head">
        <h2>Last turn in Europe</h2>
        <span class="hint">
          Turn {last} · {diplo.length} diplomatic {plural(diplo.length, 'event', 'events')}, {battles.length}{' '}
          {plural(battles.length, 'battle', 'battles')} between powers
        </span>
      </div>
      <ul class="chron">
        {items.length ? null : <li class="hint">A quiet turn: no new wars, treaties or battles between powers.</li>}
        {shown.map((l) => (
          <li class={`k-${l.type}${me && l.who.indexOf(me) >= 0 ? ' me' : ''}`}>
            <span>
              <Painted text={l.text} />
            </span>
          </li>
        ))}
        {items.length > shown.length ? <li class="hint">…and {items.length - shown.length} more in the Chronicle.</li> : null}
      </ul>
    </>
  );
}

/** What a war notice over the map says, by the kind of entry. */
export const POPS: Record<string, string> = { war: 'War declared', coalition: 'Joins the war', betrayal: 'Betrayal' };

/** One war notice: what happened, who to, and the log's own words. */
export function WarPop({ l }: { l: LogEntry }) {
  return (
    <>
      <span class="eb">
        {POPS[l.type]}
        {l.who.map((f) => (
          <Sw f={f} />
        ))}
      </span>
      {dots(l.text)}
    </>
  );
}

/** The header's gold, income a turn, and provinces held. */
export function Treasury({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!,
    net = E.income(G, me) - E.upkeep(G, me) - E.hoardLoss(F.gold);
  return (
    <>
      <span class="coin" aria-hidden="true" />
      <b>{Math.floor(F.gold)}</b> gold{' '}
      <span class="hint">
        {net >= 0 ? '+' : '−'}
        {Math.abs(net).toFixed(0)}/turn
      </span>{' '}
      · <Sw f={me} />
      <span class="tname">{F.name} · </span>
      {E.size(G, me)}
      <span class="tprov"> provinces</span>
      <span class="mobileonly">{' '}prov.</span>
    </>
  );
}
