// What the page says about a province: the hover tip, and the notes (plague, famine, its army, a leader)
// that the tip and the province card share.
import type { FactionId, GameState, ProvIndex, Province } from '../../engine/types.ts';
import { Qm } from '../components/common.tsx';
import { E, R } from '../core.ts';
import { RelChip } from '../panes/Standings.tsx';
import { armyText, leaderOf } from '../recruit.ts';

export const Crown = () => (
  <span class="crown" aria-hidden="true">
    ♛
  </span>
);
export const turnWord = (n: number) => (n === 1 ? 'turn' : 'turns');

/** Plague, a failed harvest, the army by kind and the leader if he is there. With explain, each carries its ? (the hover tip cannot take a pointer). */
export function ProvNotes({ G, me, p, explain }: { G: GameState; me: FactionId | null; p: Province; explain: boolean }) {
  const C = E.CFG;
  const plagueNear =
    p.owner === me &&
    p.men > 0 &&
    p.adj.some((j) => G.provinces[j]!.plague! > 0) &&
    E.eventStatus(G).active.some((a) => a.type === 'plague' && G.turn < a.start + C.plagueSpread && p.plagueId !== a.id);
  const why = (tip: string) => (explain ? <Qm tip={tip} /> : null);
  return (
    <>
      {p.plague! > 0 ? (
        <p class="hint evhint">
          Plague, {p.plague} more {turnWord(p.plague!)}
          {why(
            `The garrison loses ${Math.round(C.plagueToll * 100)}% a turn, and the plague spreads to neighbouring provinces that hold troops.`,
          )}
        </p>
      ) : plagueNear ? (
        <p class="hint evhint">
          Plague next door
          {why('While troops are here it may spread in. Empty the province to keep it out.')}
        </p>
      ) : null}
      {p.famine! > 0 ? (
        <p class="hint evhint">
          Failed harvest, {p.famine} more {turnWord(p.famine!)}
          {why(`Pays ${Math.round(C.harvestCut * 100)}% less, and the garrison loses ${Math.round(C.harvestLoss * 100)}% a turn.`)}
        </p>
      ) : null}
      {p.men ? <p class="kindline">{armyText(G, p.owner, p.u)}</p> : null}
      {p.u.lead ? (
        <p class="leadline">
          <Crown />{' '}
          {p.owner === me ? (
            <>
              Your leader, <b>{leaderOf(G, me)}</b>, is here.
            </>
          ) : (
            <>
              <b>{leaderOf(G, p.owner)}</b> is here
              {why(`He leads ${E.fname(G, p.owner)}. Beat this army and he may fall, and with him their realm.`)}
            </>
          )}
        </p>
      ) : null}
    </>
  );
}

/** One line of the hover tip. */
const Row = ({ k, v }: { k: string; v: string | number }) => (
  <div class="row">
    <span>{k}</span>
    <span class="num">{v}</span>
  </div>
);

/** The tip under the pointer: everything known about a province. Clicking it opens the orders it allows instead. */
export function ProvTip({ G, i }: { G: GameState; i: ProvIndex }) {
  const p = G.provinces[i]!,
    me = G.player;
  return (
    <>
      <h3>{p.name}</h3>
      <div class="hint tip-owner">
        {E.fname(G, p.owner)}
        {p.owner !== me && p.owner !== R ? <RelChip G={G} me={me} f={p.owner} /> : null}
      </div>
      <Row k="Army" v={p.men + (p.men ? ` · quality ${p.q.toFixed(1)}` : '')} />
      <Row k="Defence" v={Math.round(E.defenceOf(p, G))} />
      <Row k="Development" v={`${p.level} of ${E.CFG.levelMax}`} />
      <Row k="Wealth" v={p.wealth} />
      <Row k="Income" v={`${E.provIncome(p).toFixed(1)} gold`} />
      <ProvNotes G={G} me={me} p={p} explain={false} />
    </>
  );
}
