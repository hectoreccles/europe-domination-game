// The Provinces tab: the player's provinces by income, with their upgrades.
import { Painted, Qm } from '../components/common.tsx';
import { E, S } from '../core.ts';
import { goldText, payback } from '../format.ts';
import { settlingText } from '../rules.ts';

export function Provinces() {
  const G = S.G,
    me = G.player!,
    F = G.factions[me]!;
  const ps = E.owned(G, me).sort((a, b) => E.provIncome(b) - E.provIncome(a) || a.name.localeCompare(b.name));
  if (!ps.length) return <p>You hold no provinces.</p>;
  const keep = E.marginalKeep(G, me);
  const taxed = keep < 0.995;
  return (
    <>
      <div class="eyebrow">
        Your {ps.length} provinces · {Math.floor(F.gold)} gold to spend
        <Qm
          tip={`Each upgrade raises the province’s income by half its base wealth${taxed ? `, of which you keep ${Math.round(keep * 100)}% after the tax on a large realm,` : ''} and strengthens its walls. A captured province loses a level.`}
        />
      </div>
      <table class="provs">
        <thead>
          <tr>
            <th>Province</th>
            <th>Army</th>
            <th>Level</th>
            <th>Income</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {ps.map((p) => {
            const cost = E.improveCost(p),
              gain = p.wealth * 0.5 * keep;
            return (
              <tr>
                <td>
                  <button class="link" data-act="selp" data-i={p.i}>
                    {p.name}
                  </button>
                  {(p.unrest || 0) > 0 ? (
                    <>
                      {' '}
                      <span class="chip truce" tabIndex={0} data-tip={settlingText(p)}>
                        unsettled
                      </span>
                    </>
                  ) : null}
                </td>
                <td>{p.men}</td>
                <td>
                  <span class="lv" aria-label={`Level ${p.level}`}>
                    {Array.from({ length: E.CFG.levelMax }, (_, k) => (
                      <i class={k < p.level ? 'on' : undefined} />
                    ))}
                  </span>
                </td>
                <td>{goldText(E.provIncome(p))}</td>
                <td>
                  {p.level >= E.CFG.levelMax ? (
                    <span class="hint">Max</span>
                  ) : (
                    <button
                      data-act="dev"
                      data-i={p.i}
                      disabled={F.gold < cost}
                      title={`+${goldText(gain)} income per turn${taxed ? ' after tax' : ''}${payback(cost, gain)}`}
                    >
                      Upgrade · {cost}g
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {S.msg && S.tab === 'provinces' ? (
        <div class="flashmsg">
          <Painted text={S.msg} />
        </div>
      ) : null}
    </>
  );
}
