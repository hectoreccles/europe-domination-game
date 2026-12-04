// The start menu's list of factions to play, easiest first, with how hard each is.
import { D } from '../core.ts';
import { byDifficulty, RATE_NAME } from '../rules.ts';

export function FactionOptions() {
  return (
    <>
      <option value="">Nobody – watch the computer</option>
      {byDifficulty(D.factions).map((f) => {
        const r = (D.ratings || {})[f[0]];
        return (
          <option value={f[0]}>
            {f[1]}
            {r ? ` · ${RATE_NAME[r[0]]}` : ''}
          </option>
        );
      })}
    </>
  );
}
