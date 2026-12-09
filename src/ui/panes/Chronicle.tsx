// The Chronicle tab, and the list of a turn as it is played back.
import type { GameState, LogEntry } from '../../engine/types.ts';
import { FChip, Painted } from '../components/common.tsx';
import { News } from '../components/News.tsx';
import { type ReplayItem, S } from '../core.ts';
import { year } from '../format.ts';
import { itemText, OPENING } from '../replay.ts';

// A card another court drew: shown only as badges in the Courts tab, never in the Chronicle or the news.
export function otherCard(G: GameState, l: LogEntry) {
  return l.type === 'card' && l.who[0] !== G.player;
}
export const MAJOR: Record<string, 1> = {
  event: 1,
  event2: 1,
  war: 1,
  coalition: 1,
  alliance: 1,
  betrayal: 1,
  peace: 1,
  fall: 1,
  victory: 1,
};

const gap = { margin: '0 0 8px' };

export function Chronicle() {
  const G = S.G,
    me = G.player,
    rp = S.replay,
    LT = S.lastTurn;
  if (rp)
    return (
      <div class="pane-fill">
        <div class="rphead">
          <span>
            <b>Turn {rp.t0}</b> · AD {year(rp.t0)}
          </span>
          <span class="hint num">
            {Math.min(rp.i + 1, rp.items.length)} of {rp.items.length}
          </span>
          {rp.wait ? <span class="hint">Waiting for your answer</span> : <button data-act="skip">Skip</button>}
        </div>
        <div class="pane-scroll" id="chronlog">
          {rp.i < 0 ? (
            <p class="hint" style={gap}>
              {OPENING}
            </p>
          ) : (
            <ReplayList items={rp.items} upto={Math.min(rp.i, rp.items.length - 1)} live />
          )}
        </div>
      </div>
    );
  if (S.chron === 'turn' && !LT) S.chron = 'major';
  const filter = (value: string, label: string) => (
    <label>
      <input type="radio" name="cf" value={value} checked={S.chron === value} /> {label}
    </label>
  );
  const filters = (
    <div class="filters">
      {filter('major', 'Treaties')}
      {filter('all', 'All')}
      {me ? filter('me', 'Yours') : null}
      {LT ? filter('turn', 'Last turn') : null}
    </div>
  );
  if (S.chron === 'turn' && LT)
    return (
      <div class="pane-fill">
        <News G={G} />
        {filters}
        <div class="pane-scroll" id="chronlog">
          <p class="hint" style={gap}>
            Turn {LT.turn}, in the order it was played.
          </p>
          <ReplayList items={LT.items} upto={LT.items.length - 1} live={false} />
        </div>
      </div>
    );
  const items: LogEntry[] = [];
  for (let i = G.log.length - 1; i >= 0 && items.length < 250; i--) {
    const l = G.log[i]!;
    if (otherCard(G, l)) continue;
    if (S.chron === 'major' && !MAJOR[l.type]) continue;
    if (S.chron === 'me' && l.who.indexOf(me!) < 0) continue;
    if (S.chron === 'all' && l.type === 'tech') continue;
    items.push(l);
  }
  return (
    <div class="pane-fill">
      <News G={G} />
      {filters}
      <ul class="chron pane-scroll" id="chronlog">
        {items.length ? null : <li class="hint">Nothing yet.</li>}
        {/* Dated like a journal: each turn's entries stand under a rule with its year, and run the full width. */}
        {items.flatMap((l, k) => {
          const entry = (
            <li class={`k-${l.type}`}>
              <Painted text={l.text} />
            </li>
          );
          return k > 0 && items[k - 1]!.turn === l.turn
            ? [entry]
            : [
                <li class="chron-year" title={`Turn ${l.turn}`}>
                  {year(l.turn)}
                </li>,
                entry,
              ];
        })}
      </ul>
    </div>
  );
}

/** One turn as it was played back: power by power, each with what it did and the battles it started. */
export function ReplayList({ items, upto, live }: { items: ReplayItem[]; upto: number; live: boolean }) {
  const G = S.G,
    me = G.player,
    rows = [];
  let grp: string | null | undefined;
  for (let k = 0; k <= upto; k++) {
    const it = items[k]!,
      who = it.r ? it.r.who : it.l!.who,
      type = it.r ? it.r.type : it.l!.type;
    if (!k || it.f !== grp) {
      grp = it.f;
      rows.push(
        <li class="grp">
          {grp ? (
            <>
              <FChip f={grp} />
              {G.factions[grp]!.name}
            </>
          ) : (
            'After the battles'
          )}
        </li>,
      );
    }
    rows.push(
      <li class={`k-${type}${me && who.indexOf(me) >= 0 ? ' me' : ''}${live && k === upto ? ' now' : ''}`}>
        <Painted text={itemText(it)} />
      </li>,
    );
  }
  return <ul class="chron rp">{rows}</ul>;
}
