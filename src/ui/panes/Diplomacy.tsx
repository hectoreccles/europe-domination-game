// The Diplomacy tab and the proposals waiting for an answer.
import type { FactionId, GameState } from '../../engine/types.ts';
import { Painted, Sw } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { alliesWarn } from '../format.ts';
import { STYLE_NAME, STYLE_TAG } from '../saves.ts';
import { RelChip } from './Standings.tsx';

/** Red for hostile, blue for friendly, stronger the further from 0. */
export function relColor(v: number) {
  const a = Math.min(1, Math.abs(v) / 100) * 0.85;
  return v < 0 ? `rgba(200,62,50,${a})` : `rgba(52,112,196,${a})`;
}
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
/** Under Varied, the style a court was dealt. */
export function StyleLine({ G, f }: { G: GameState; f: FactionId }) {
  const st = G.factions[f]!.style;
  return G.style === 'varied' && st ? (
    <div class="warwith">
      Plays as {STYLE_NAME[st]}, {STYLE_TAG[st]}.
    </div>
  ) : null;
}

/** Offers from the computer courts: alliances, peace, and calls to join a war. */
export function Proposals() {
  const G = S.G;
  return (
    <>
      {G.proposals.map((p, i) => {
        const from = G.factions[p.from];
        if (!from || !from.alive) return null;
        const g = p.type === 'alliance' ? (p.why ? p : E.allianceGround(G, p.from, G.player!)) : null;
        const why = !g
          ? ''
          : g.why === 'enemy'
            ? ` You are both at war with ${G.factions[g.against!]!.name}.`
            : g.why === 'leader'
              ? ` You both face Europe’s leader, ${G.factions[g.against!]!.name}.`
              : ' You share a border.';
        const text =
          p.type === 'alliance'
            ? `${from.name} propose an alliance.${why}`
            : p.type === 'peace'
              ? `${from.name} offer peace.`
              : `${from.name} call on you to join their war against ${G.factions[p.against!]!.name}.`;
        return (
          <div class="notice">
            <span>
              <Painted text={text} />
            </span>
            <div class="acts">
              <button class="primary" data-act="accept" data-i={i}>
                Accept
              </button>
              <button data-act="decline" data-i={i}>
                Decline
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

/** How the player stands with one court, on two lines: name and feeling with the buttons to change it, then its wars. */
function CourtRow({ G, me, f }: { G: GameState; me: FactionId; f: FactionId }) {
  const r = Math.round(G.rel[f]![me]!),
    war = E.atWar(G, me, f),
    al = E.allied(G, me, f),
    name = G.factions[f]!.name;
  const k = me < f ? `${me}|${f}` : `${f}|${me}`;
  let acts;
  // A court answers one offer of peace a turn.
  if (war)
    acts =
      G.peaceAsked && G.peaceAsked[f] === G.turn ? (
        <button disabled title="They refused this turn. Ask again next turn.">
          Refused
        </button>
      ) : (
        <button data-act="peace" data-f={f} title={`Offer peace to ${name}`}>
          Peace
        </button>
      );
  else {
    const wt = ((G.truces[k] ? `Truce until turn ${G.truces[k]}; breaking it angers everyone. ` : '') + alliesWarn(G, me, f)).trim();
    acts = (
      <>
        {al ? (
          <button data-act="break" data-f={f} title={`Break the alliance with ${name}`}>
            Break
          </button>
        ) : (
          <button data-act="ally" data-f={f} title={`Propose an alliance to ${name}`}>
            Ally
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
        <span class="sw" style={{ background: G.factions[f]!.color }} />
        <span class="dip-who">{name}</span>
        <RelChip G={G} me={me} f={f} />
      </div>
      <span class="dip-feel" data-tip={`How ${name} feel about you, from −100 to +100`} tabIndex={0}>
        <span class="num">
          {r > 0 ? '+' : ''}
          {r}
        </span>
        <span class="dip-relbar">
          <i
            style={{
              left: `${r < 0 ? 50 + r / 2 : 50}%`,
              width: `${Math.abs(r) / 2}%`,
              background: r < 0 ? 'var(--war)' : 'var(--ally)',
            }}
          />
        </span>
      </span>
      <div class="dip-acts">{acts}</div>
      <WarLine G={G} f={f} />
      <StyleLine G={G} f={f} />
    </div>
  );
}

/** How each living court feels about each other one. */
function Matrix({ G }: { G: GameState }) {
  const alive = G.order.filter((f) => G.factions[f]!.alive);
  return (
    <>
      <div class="eyebrow">How each row feels about each column</div>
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
                  const v = Math.round(G.rel[a]![b]!),
                    mark = E.atWar(G, a, b) ? '⚔' : E.allied(G, a, b) ? '◆' : '';
                  return (
                    <td
                      data-tip={`${G.factions[a]!.name} → ${G.factions[b]!.name}: ${v}`}
                      style={{ background: relColor(v), color: Math.abs(v) > 55 ? '#fff' : 'inherit' }}
                    >
                      {mark || ''}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div class="legend">
        <span>
          <span class="sw" style={{ display: 'inline-block', verticalAlign: '-1px', background: relColor(-90) }} /> hostile
        </span>
        <span>
          <span class="sw" style={{ display: 'inline-block', verticalAlign: '-1px', background: relColor(80) }} /> friendly
        </span>
        <span>⚔ at war</span>
        <span>◆ allied</span>
      </div>
    </>
  );
}

/** The two views of the tab: the courts one by one, or the table of how every court feels about every other. */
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
      {opt('matrix', 'All relations')}
    </div>
  );
}

export function Diplomacy() {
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
          {S.msg && S.tab === 'diplomacy' ? (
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
                  </div>
                  <WarLine G={G} f={f} />
                  <StyleLine G={G} f={f} />
                </div>
              ))}
          </div>
        </>
      )}
    </>
  );
}
