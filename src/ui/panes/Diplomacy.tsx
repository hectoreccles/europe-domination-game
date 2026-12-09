// The Courts tab: the standings, then war, peace and alliances with each court, and what the courts seek of you.
import type { FactionId, GameState } from '../../engine/types.ts';
import { CourtCards } from '../components/Cards.tsx';
import { Painted, Sw } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { alliesWarn, shade } from '../format.ts';
import { RelChip, Standings } from './Standings.tsx';

const names = (G: GameState, list: FactionId[]) => list.map((f) => G.factions[f]!.name).join(', ');

/** Who f is at war and allied with. */
export function WarLine({ G, f }: { G: GameState; f: FactionId }) {
  const w = E.enemies(G, f),
    a = E.allies(G, f);
  return (
    <div class="warwith">
      At war with: {w.length ? <b>{names(G, w)}</b> : 'nobody'}
      {a.length ? (
        <>
          {' · Allied with: '}
          <em>{names(G, a)}</em>
        </>
      ) : null}
    </div>
  );
}
/** What the courts sought of you last turn and you did not seek back: return it to make it this turn. */
export function Proposals() {
  const G = S.G,
    me = G.player!;
  return (
    <>
      {G.proposals.map((p, i) => {
        const from = G.factions[p.from];
        if (p.to !== me || !from || !from.alive || (p.type !== 'peace' && p.type !== 'alliance')) return null;
        if (!E.canSeek(G, me, p.from, p.type)) return null;
        const mine = E.seeking(G, me, p.from) === p.type;
        const text =
          p.type === 'alliance'
            ? `${from.name} seek an alliance with you.${mine ? ' You seek it too: it is made when the turn ends, if they still want it.' : ''}`
            : `${from.name} seek peace.${mine ? ' You seek it too: it is made when the turn ends, if they still want it.' : ''}`;
        return (
          <div class="notice">
            <span>
              <Painted text={text} />
            </span>
            <div class="acts">
              <button class={mine ? '' : 'primary'} data-act="accept" data-i={i} aria-pressed={mine}>
                {mine ? 'Take back' : p.type === 'alliance' ? 'Seek it too' : 'Seek peace too'}
              </button>
              <button data-act="decline" data-i={i}>
                Dismiss
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}

const ABBR: Record<FactionId, string> = {
  english: 'ENG',
  french: 'FRA',
  hre: 'HRE',
  italians: 'ITA',
  spanish: 'SPA',
  danes: 'DAN',
  polish: 'POL',
  byzantines: 'BYZ',
  turks: 'TUR',
  egyptians: 'EGY',
  almohads: 'ALM',
};

/** How the player stands with one court, on two lines: its name with the buttons to change it, then its wars. */
function CourtRow({ G, me, f }: { G: GameState; me: FactionId; f: FactionId }) {
  const war = E.atWar(G, me, f),
    al = E.allied(G, me, f),
    name = G.factions[f]!.name,
    sought = E.seeking(G, me, f);
  const k = me < f ? `${me}|${f}` : `${f}|${me}`;
  let acts;
  if (war) {
    const can = E.canSeek(G, me, f, 'peace');
    acts = (
      <button
        data-act="peace"
        data-f={f}
        disabled={!can && sought !== 'peace'}
        aria-pressed={sought === 'peace'}
        title={
          can || sought === 'peace'
            ? `Seek peace with ${name}: made when the turn ends if they seek it too`
            : `Peace can be sought after ${E.CFG.peaceAfter} turns of war`
        }
      >
        {sought === 'peace' ? 'Seeking peace' : 'Seek peace'}
      </button>
    );
  } else {
    const wt = ((G.truces[k] ? `Truce until turn ${G.truces[k]}. ` : '') + alliesWarn(G, me, f)).trim();
    acts = (
      <>
        {al ? (
          <button data-act="break" data-f={f} title={`Break the alliance with ${name}`}>
            Break
          </button>
        ) : (
          <button
            data-act="ally"
            data-f={f}
            disabled={!E.canSeek(G, me, f, 'alliance') && sought !== 'alliance'}
            aria-pressed={sought === 'alliance'}
            title={`Seek an alliance with ${name}: made when the turn ends if they seek it too`}
          >
            {sought === 'alliance' ? 'Seeking alliance' : 'Seek alliance'}
          </button>
        )}
        <button class="danger" data-act="war" data-f={f} title={`Declare war on ${name}${wt ? `. ${wt}` : ''}`}>
          War
        </button>
      </>
    );
  }
  return (
    <div class="dip-row">
      <div class="fname dip-name">
        <span class="sw" style={{ background: shade(G.factions[f]!.color) }} />
        <span class="dip-who">{name}</span>
        <RelChip G={G} me={me} f={f} />
        <CourtCards G={G} f={f} />
      </div>
      <div class="dip-acts">{acts}</div>
      <WarLine G={G} f={f} />
    </div>
  );
}

/** Every pair of living courts: at war, allied or at truce. */
function Matrix({ G }: { G: GameState }) {
  const alive = G.order.filter((f) => G.factions[f]!.alive);
  const look = (a: FactionId, b: FactionId) => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    return E.atWar(G, a, b)
      ? { mark: '⚔', bg: 'rgba(200,62,50,0.75)', tip: 'at war' }
      : E.allied(G, a, b)
        ? { mark: '◆', bg: 'rgba(52,112,196,0.7)', tip: 'allied' }
        : G.truces[k]
          ? { mark: '·', bg: 'rgba(120,120,120,0.35)', tip: `truce until turn ${G.truces[k]}` }
          : { mark: '', bg: 'transparent', tip: 'at peace' };
  };
  return (
    <>
      <div class="eyebrow">Wars, alliances and truces</div>
      <div style={{ overflowX: 'auto' }}>
        <table class="matrix">
          <tbody>
            <tr>
              <th />
              {alive.map((f) => (
                <th class="rot">
                  <span>{ABBR[f]}</span>
                </th>
              ))}
            </tr>
            {alive.map((a) => (
              <tr>
                <th style={{ textAlign: 'right' }}>{ABBR[a]}</th>
                {alive.map((b) => {
                  if (a === b) return <td style={{ background: 'var(--line)' }} />;
                  const l = look(a, b);
                  return (
                    <td
                      data-tip={`${G.factions[a]!.name} and ${G.factions[b]!.name}: ${l.tip}`}
                      style={{ background: l.bg, color: l.mark ? '#fff' : 'inherit' }}
                    >
                      {l.mark}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="legend">
        <span>⚔ at war</span>
        <span>◆ allied</span>
        <span>· truce</span>
      </div>
    </>
  );
}

/** The two views of the tab: the courts one by one, or the table of every court's wars and alliances. */
function ViewToggle({ first }: { first: string }) {
  const v = S.dipView || 'courts',
    opt = (value: string, label: string) => (
      <label>
        <input type="radio" name="dv" value={value} checked={v === value} /> {label}
      </label>
    );
  return (
    <div class="filters">
      {opt('courts', first)}
      {opt('matrix', 'All courts')}
    </div>
  );
}

function Diplomacy() {
  const G = S.G,
    me = G.player,
    player = !!me && G.factions[me]!.alive;
  if (S.dipView === 'matrix')
    return (
      <>
        {player ? <Proposals /> : null}
        <ViewToggle first={player ? 'Your courts' : 'Wars and alliances'} />
        <Matrix G={G} />
      </>
    );
  return (
    <>
      {player ? (
        <>
          <Proposals />
          <ViewToggle first="Your courts" />
          <div class="dip-you">
            <div class="fname">
              <Sw f={me!} />
              {G.factions[me!]!.name}
            </div>
            <WarLine G={G} f={me!} />
          </div>
          <div class="dip-list">
            {G.order
              .filter((f) => f !== me && G.factions[f]!.alive)
              .map((f) => (
                <CourtRow G={G} me={me!} f={f} />
              ))}
          </div>
          {S.msg && S.tab === 'courts' ? (
            <div class="flashmsg">
              <Painted text={S.msg} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <ViewToggle first="Wars and alliances" />
          <div class="dip-list">
            {G.order
              .filter((f) => G.factions[f]!.alive)
              .map((f) => (
                <div class="dip-row">
                  <div class="fname dip-name">
                    <Sw f={f} />
                    <span class="dip-who">{G.factions[f]!.name}</span>
                    <CourtCards G={G} f={f} />
                  </div>
                  <WarLine G={G} f={f} />
                </div>
              ))}
          </div>
        </>
      )}
    </>
  );
}

/** The Courts tab: how the courts stand, then where you stand with each. */
export function Courts() {
  return (
    <>
      <Standings />
      <div class="eyebrow courts-dip">Diplomacy</div>
      <Diplomacy />
    </>
  );
}
