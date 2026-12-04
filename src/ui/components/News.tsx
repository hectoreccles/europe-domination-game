// The news of the last turn (top of the Chronicle), the war notices flashed over the map, and the treasury in the header.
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

/** Every war, treaty and battle between powers in the turn just played: the first `limit`, the rest left to the log below. */
export function News({ G, limit = 5 }: { G: GameState; limit?: number }) {
  const me = G.player;
  const last = G.history.length > 1 ? G.history[G.history.length - 1]!.turn : null;
  if (last == null) return null;
  const diplo: LogEntry[] = [],
    battles: LogEntry[] = [];
  for (const l of G.log) {
    if ((l.turn !== last && !((l.type === 'event' || l.type === 'event2') && l.turn === G.turn)) || !NEWS[l.type] || otherCard(G, l))
      continue;
    if (l.who.indexOf(R) >= 0) continue; // fights with rebels are routine
    (BATTLE.indexOf(l.type) >= 0 ? battles : diplo).push(l);
  }
  const items = diplo.concat(battles),
    shown = items.slice(0, limit);
  return (
    <section class="news">
      <div class="news-head">
        <h2 class="news-title">Last turn in Europe</h2>
        <span class="hint">
          Turn {last} · {diplo.length} diplomatic, {battles.length} {plural(battles.length, 'battle', 'battles')}
        </span>
      </div>
      <ul class="news-list">
        {items.length ? null : <li class="hint">A quiet turn: no new wars, treaties or battles between powers.</li>}
        {shown.map((l) => (
          <li class={me && l.who.indexOf(me) >= 0 ? 'news-me' : undefined}>
            <Painted text={l.text} />
          </li>
        ))}
        {items.length > shown.length ? <li class="hint">…and {items.length - shown.length} more below.</li> : null}
      </ul>
    </section>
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
