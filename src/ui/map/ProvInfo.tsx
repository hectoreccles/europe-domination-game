// What the page says about a province beyond its numbers: plague, famine, its army and a leader.
// The province card shows these as notes; the hover tip (tip.ts) uses the same words.
import type { FactionId, GameState, Province } from '../../engine/types.ts';
import { Qm } from '../components/common.tsx';
import { E } from '../core.ts';
import { armyText, leaderOf } from '../recruit.ts';

export const Crown = () => (
  <span class="crown" aria-hidden="true">
    ♛
  </span>
);
export const turnWord = (n: number) => (n === 1 ? 'turn' : 'turns');

/** The plague here or next door, in words, or null. */
export function plagueText(G: GameState, me: FactionId | null, p: Province) {
  if (p.plague! > 0) return `Plague, ${p.plague} more ${turnWord(p.plague!)}`;
  const near =
    p.owner === me &&
    p.men > 0 &&
    p.adj.some((j) => G.provinces[j]!.plague! > 0) &&
    E.eventStatus(G).active.some((a) => a.type === 'plague' && G.turn < a.start + E.CFG.plagueSpread && p.plagueId !== a.id);
  return near ? 'Plague next door' : null;
}
/** A failed harvest here, in words, or null. */
export function famineText(p: Province) {
  return p.famine! > 0 ? `Failed harvest, ${p.famine} more ${turnWord(p.famine!)}` : null;
}

/** Plague, a failed harvest, the army by kind and the leader if he is there. With explain, each carries its ? (the hover tip cannot take a pointer). */
export function ProvNotes({ G, me, p, explain }: { G: GameState; me: FactionId | null; p: Province; explain: boolean }) {
  const C = E.CFG,
    plague = plagueText(G, me, p),
    famine = famineText(p);
  const why = (tip: string) => (explain ? <Qm tip={tip} /> : null);
  return (
    <>
      {plague ? (
        <p class="hint evhint">
          {plague}
          {why(
            p.plague! > 0
              ? `The garrison loses ${Math.round(C.plagueToll * 100)}% a turn, and the plague spreads to neighbouring provinces that hold troops.`
              : 'While troops are here it may spread in. Empty the province to keep it out.',
          )}
        </p>
      ) : null}
      {famine ? (
        <p class="hint evhint">
          {famine}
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
