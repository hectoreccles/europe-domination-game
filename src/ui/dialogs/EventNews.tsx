// The dialog that opens once a turn is over when events began or were announced.
import type { EventWarning, FactionId, GameState, LogEntry } from '../../engine/types.ts';
import { Painted } from '../components/common.tsx';
import { PopeChoice } from '../panes/Command.tsx';
import { leaderOf } from '../recruit.ts';

/** The button that closes the dialog. */
function Ok({ label, onOk }: { label: string; onOk: () => void }) {
  return (
    <div class="action" style="justify-content:center;margin-top:14px">
      <button class="primary" id="cardwinOk" onClick={onOk}>
        {label}
      </button>
    </div>
  );
}

/**
 * The events that began or were announced this turn. `warn` is the one announced, when this is its
 * announcement; under a schism the player picks a pope here, and onPope takes the choice.
 */
export function EventNews(props: {
  G: GameState;
  me: FactionId;
  ls: LogEntry[];
  warn: EventWarning | null;
  onOk: () => void;
  onPope: (side: string) => void;
}) {
  const { G, me, ls, warn, onOk, onPope } = props;
  const mine = ls.filter((l) => !l.who.length || l.who.length > 1 || l.who[0] === me),
    others = ls.length - mine.length;
  const t = warn && warn.type === 'unrest' && warn.targets ? warn.targets[me] : null;
  return (
    <>
      <div class="evcard">
        {mine.map((l) => (
          <p class={l.who.length === 1 && l.who[0] === me ? 'me' : undefined}>
            <Painted text={l.text} />
          </p>
        ))}
        {t != null && G.provinces[t]!.owner === me ? (
          <p class="me">
            Yours is {G.provinces[t]!.name}. Move {leaderOf(G, me)} there to keep it loyal; otherwise its garrison falls back to a
            neighbouring province.
          </p>
        ) : null}
        {others ? (
          <p class="hint">
            {others}
            {others === 1 ? ' other realm was' : ' other realms were'} hit too: see the Chronicle.
          </p>
        ) : null}
      </div>
      {warn && warn.type === 'schism' && warn.sides && warn.sides[me] != null ? (
        <div class="evcard">
          <PopeChoice G={G} me={me} w={warn} onPick={onPope} />
        </div>
      ) : null}
      <Ok label="Understood" onOk={onOk} />
    </>
  );
}
