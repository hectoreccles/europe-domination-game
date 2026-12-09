// Compares two arena runs on the same games (tools/arena.ts --out, same --base and --games): how much better
// agent A did than agent B in the same seat of the same game. This is the fair test of "plays a court better":
// some seats are far harder than others, and pairing takes that out.
//
//   npm run compare -- a.json b.json
import { readFileSync } from 'node:fs';

interface Run {
  hero: string;
  field: string;
  base: number;
  games: { seat: string; score: number; share: number; won: boolean }[];
}
const [a, b] = process.argv.slice(2).map((p) => JSON.parse(readFileSync(p, 'utf8')) as Run);
if (a.base !== b.base) throw new Error('the runs were not played on the same seeds');
const n = Math.min(a.games.length, b.games.length);
function paired(key: 'score' | 'share') {
  const d = Array.from({ length: n }, (_, i) => a.games[i][key] - b.games[i][key]);
  const m = d.reduce((x, y) => x + y, 0) / n,
    v = d.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, n - 1);
  return { m, h: 1.96 * Math.sqrt(v / n), better: d.filter((x) => x > 1e-9).length, worse: d.filter((x) => x < -1e-9).length };
}
const pc = (x: number) => `${(x * 100).toFixed(1)}%`;
console.log(
  `${a.hero} against ${b.hero}, each against a field of ${a.field === b.field ? a.field : `${a.field} / ${b.field}`}, ${n} games`,
);
for (const k of ['score', 'share'] as const) {
  const p = paired(k);
  console.log(`  ${k}: ${pc(p.m)} ± ${pc(p.h)} (better in ${p.better} games, worse in ${p.worse})`);
}
