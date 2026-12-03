// The Past games dialog: totals by level, and one row per finished game, newest first.
import { pastGames } from '../past.ts';

interface PastGame {
  at: number;
  mode: string;
  name: string;
  color: string;
  result: 'win' | 'loss' | 'surrender';
  how: string;
  turns: number;
  peak: number;
  peakShare: number;
  final: number;
  captured: number;
  lost: number;
  won: number;
  lostB: number;
  wars: number;
  betrayals: number;
  hegTurns: number;
}

// Hardest first, and within a level Feudal, then the other play styles.
const LEVELS = ['Absurd', 'Outrageous', 'Extremely Hard', 'Very Hard', 'Hard', 'Medium', 'Easy'],
  STY = ['', 'Cunning', 'Vigilant', 'Varied'];
function rank(m: string) {
  const a = m.split(' · ');
  return LEVELS.indexOf(a[0]!) * 10 + STY.indexOf(a[1] || '');
}

const COLUMNS: [string, string?][] = [
  ['Date'],
  ['Mode'],
  ['Faction'],
  ['Result'],
  ['Turns'],
  ['Peak provinces', 'Most provinces held at once'],
  ['Peak income', 'Highest share of Europe’s income'],
  ['Final', 'Provinces held at the end'],
  ['Taken / lost', 'Provinces taken / lost'],
  ['Battles', 'Battles won / lost'],
  ['Wars started', 'Wars you declared (betrayals of a truce or alliance in brackets)'],
  ['Hegemon', 'Turns you spent as hegemon (not on Easy)'],
];

export function PastGames() {
  const list = pastGames() as PastGame[];
  if (!list.length)
    return (
      <p>
        No finished games yet. Every game you play to the end (a win, a loss or a surrender) is listed here. Games are kept in this browser
        only.
      </p>
    );
  const modes = list
    .map((r) => r.mode)
    .filter((m, i, a) => a.indexOf(m) === i)
    .sort((a, b) => rank(a) - rank(b));
  const wins = list.filter((r) => r.result === 'win');
  return (
    <>
      <div class="stats">
        <div class="stat">
          <b>{list.length}</b>
          <span class="hint">games</span>
        </div>
        {modes.map((m) => {
          const g = list.filter((r) => r.mode === m),
            w = g.filter((r) => r.result === 'win').length;
          return (
            <div class="stat">
              <b>
                {w} / {g.length}
              </b>
              <span class="hint">
                won on {m} ({Math.round((w / g.length) * 100)}%)
              </span>
            </div>
          );
        })}
        {wins.length ? (
          <div class="stat">
            <b>{Math.min(...wins.map((r) => r.turns))}</b>
            <span class="hint">fastest win, in turns</span>
          </div>
        ) : null}
        <div class="stat">
          <b>{Math.max(...list.map((r) => r.peak))}</b>
          <span class="hint">most provinces held</span>
        </div>
      </div>
      <div class="scroll">
        <table>
          <tbody>
            <tr>
              {COLUMNS.map(([name, title]) => (
                <th title={title}>{name}</th>
              ))}
            </tr>
            {list.map((r) => (
              <tr>
                <td>{new Date(r.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td>{r.mode}</td>
                <td>
                  <span class="sw" style={{ background: r.color }} />
                  {r.name}
                </td>
                <td>
                  <span class={`r-${r.result}`}>{r.result === 'win' ? 'Win' : r.result === 'loss' ? 'Loss' : 'Surrender'}</span>{' '}
                  <span class="hint">{r.how}</span>
                </td>
                <td class="num">{r.turns}</td>
                <td class="num">{r.peak}</td>
                <td class="num">{Math.round(r.peakShare * 100)}%</td>
                <td class="num">{r.final}</td>
                <td class="num">
                  {r.captured} / {r.lost}
                </td>
                <td class="num">
                  {r.won} / {r.lostB}
                </td>
                <td class="num">
                  {r.wars}
                  {r.betrayals ? ` (${r.betrayals})` : ''}
                </td>
                <td class="num">{r.mode.indexOf('Easy') !== 0 ? r.hegTurns : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="hint">
        Kept in this browser only, newest first (up to 200 games). Games you abandon by starting a new one are not recorded.{' '}
        <button data-act="clearpast">Clear history</button>
      </p>
    </>
  );
}
