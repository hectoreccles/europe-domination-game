// The Raise troops dialog: pick a ready-made mix and a number of men, or set each kind yourself.

import type { FactionId, GameState, Kind } from '../../engine/types.ts';
import { TroopGlyph } from '../components/TroopGlyph.tsx';
import { E, S } from '../core.ts';
import { menText } from '../format.ts';
import { armyText, beats, MIX_BLURB, MIX_NAME, mixSplit, REC_MODES, signed } from '../recruit.ts';

/** A kind boosted by a fortune card, or made cheaper by an armourers' guild. */
function BoostTag({ G, f, k }: { G: GameState; f: FactionId; k: Kind }) {
  const b = E.boostOf(G, f),
    c = G.factions[f]!.cheap as Record<Kind, number> | undefined;
  return (
    <>
      {b && b[k] ? (
        <span class="bst" title={`Fights ${Math.round(b[k] * 100)}% harder, from a fortune card`}>
          +{Math.round(b[k] * 100)}%
        </span>
      ) : null}
      {c && c[k] ? (
        <span class="bst cheap" title={`Costs ${Math.round(c[k] * 100)}% less, from an armourers’ guild`}>
          {Math.round(c[k] * 100)}% off
        </span>
      ) : null}
    </>
  );
}

/** What the order costs, and what it does to the province's defence and the realm's income. */
function RecruitAfter({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!,
    R = S.rec!,
    u = R.u,
    p = G.provinces[R.at]!,
    men = E.total(u),
    cost = E.armyCost(F, u);
  const after = {
    owner: me,
    u: E.addArmy(E.copyArmy(p.u), u),
    level: p.level,
    q: men + p.men ? (p.q * p.men + F.tech * men) / (p.men + men) : 0,
  };
  const net = E.income(G, me) - E.upkeep(G, me);
  const ink = { color: 'var(--ink)' };
  return (
    <>
      <div class="rsum">
        <span>
          <b>{menText(men)}</b> · {cost} gold
        </span>
        <span class="hint" title={`Defence of ${p.name}, and income a turn after upkeep`}>
          Defence {Math.round(E.defenceOf(p, G))} → <b style={ink}>{Math.round(E.defenceOf(after as typeof p, G))}</b> · income{' '}
          {signed(net)} → <b style={ink}>{signed(net - E.upkeepOf(u))}</b>
        </span>
      </div>
      {cost > F.gold ? (
        <p style={{ margin: '6px 0 0', color: 'var(--war)' }}>
          That costs {cost} gold and you have {Math.floor(F.gold)}.
        </p>
      ) : null}
      <div class="action">
        <button class="primary" data-act="dorecruit" disabled={!(men && cost <= F.gold)}>
          Raise {menText(men)}
        </button>
        <button data-rclear="1" disabled={!men}>
          Clear
        </button>
        <button data-act="recclose">Cancel</button>
      </div>
    </>
  );
}

function RecruitMain({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!,
    R = S.rec!,
    p = G.provinces[R.at]!;
  return (
    <>
      <div class="rtop">
        <span class="gold num">
          <span class="coin" />
          <b>{Math.floor(F.gold)}</b> gold
        </span>
        <span class="hint">Here: {p.men ? armyText(G, me, p.u) : 'nobody'}</span>
      </div>
      <div class="mixes" role="radiogroup" aria-label="Mix of troops">
        {REC_MODES.map((m) => (
          <button
            role="radio"
            id={`rm-${m}`}
            title={MIX_BLURB[m] + (m === 'custom' ? '' : ` ${mixSplit(E.presetMix(G, me, m))}.`)}
            aria-checked={R.mode === m}
            data-rmode={m}
            class={R.mode === m ? 'on' : ''}
          >
            {MIX_NAME[m]}
          </button>
        ))}
      </div>
      <div class="rmen" id="rnrow" hidden={R.mode === 'custom'}>
        <span>Men</span>
        <div class="stepper">
          <button data-rstep="-1" data-hold="1" aria-label="One man fewer">
            −
          </button>
          <b id="rn">{R.n}</b>
          <button data-rstep="1" data-hold="1" aria-label="One man more">
            +
          </button>
        </div>
        <button class="kmax" data-rmax="1" title="As many as your gold pays for">
          Max
        </button>
      </div>
      <ul class="rkinds">
        {E.KINDS.filter((k) => E.canRaise(F, k)).map((k) => {
          const U = E.UNITS[k]!;
          return (
            <li id={`rr-${k}`} class={R.u[k] ? 'on' : ''} title={`${U.blurb} ${beats(k)}`}>
              <div class="rk">
                <b>
                  <TroopGlyph k={k} /> {U.name}
                </b>
                <BoostTag G={G} f={me} k={k} />
                <small>
                  {E.unitCost(F, k)} gold{p.u[k] ? ` · ${p.u[k]} here` : ''}
                </small>
              </div>
              <div class="stepper">
                <button data-kstep="-1" data-k={k} data-hold="1" aria-label={`One ${U.name} fewer`}>
                  −
                </button>
                <b id={`rk-${k}`}>{R.u[k] || 0}</b>
                <button data-kstep="1" data-k={k} data-hold="1" aria-label={`One ${U.name} more`}>
                  +
                </button>
              </div>
              <button class="kmax" data-kmax={k} title={`Spend the rest of your gold on ${U.name.toLowerCase()}`}>
                Max
              </button>
            </li>
          );
        })}
      </ul>
      <div id="rafter">
        <RecruitAfter G={G} me={me} />
      </div>
    </>
  );
}

/** The ? view: the presets, the full table of kinds, and how recruits work. */
function RecruitHelp({ G, me }: { G: GameState; me: FactionId }) {
  const F = G.factions[me]!,
    p = G.provinces[S.rec!.at]!;
  return (
    <>
      <p style={{ margin: '4px 0 8px' }}>
        Choose a mix and how many men, or buy each kind yourself with By kind. Max fills the order with as many as your gold pays for.
        Recruits are quality {F.tech}: they defend at once and can march from next turn.
      </p>
      <ul style={{ margin: '0 0 8px', paddingLeft: '20px' }}>
        {['offensive', 'balanced', 'defensive'].map((m) => (
          <li>
            <b>{MIX_NAME[m]}.</b> {MIX_BLURB[m]} <span class="hint">{mixSplit(E.presetMix(G, me, m))}</span>
          </li>
        ))}
      </ul>
      <table class="kinds">
        <thead>
          <tr>
            <th>Kind</th>
            <th>Attack</th>
            <th>Defence</th>
            <th>Price</th>
            <th>Upkeep</th>
            <th>Here</th>
          </tr>
        </thead>
        <tbody>
          {E.KINDS.filter((k) => E.canRaise(F, k)).map((k) => {
            const U = E.UNITS[k]!;
            return (
              <tr>
                <td>
                  <b>{U.name}</b>
                  <BoostTag G={G} f={me} k={k} />
                  <small>
                    {U.blurb} {beats(k)}
                  </small>
                </td>
                <td>{U.att}</td>
                <td>{U.def}</td>
                <td>{E.unitCost(F, k)}g</td>
                <td>{(U.up * E.CFG.upkeep).toFixed(2)}</td>
                <td>{p.u[k] || '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p class="hint">Upkeep is gold a turn for each man. The Rules list every matchup.</p>
      <div class="action">
        <button class="primary" data-rhelp="0">
          Back
        </button>
      </div>
    </>
  );
}

export function RecruitBody() {
  const G = S.G,
    me = G.player!;
  return S.rec!.help ? <RecruitHelp G={G} me={me} /> : <RecruitMain G={G} me={me} />;
}
