// One-off codemod: adds parameter types to the engine's top-level functions from the engine's naming
// conventions (G is the game, f a court id, p a province, u an army…), with per-function overrides.
// Run once after split-engine.cjs; the remaining type errors were then fixed by hand.
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '../../');
const parser = require(`${ROOT}node_modules/@babel/parser`);
const traverse = require(`${ROOT}node_modules/@babel/traverse`).default;
const DIR = `${ROOT}src/engine/`;

const BY_NAME = {
  G: 'GameState', C: 'GameState', F: 'Faction', P: 'Pending',
  f: 'FactionId', o: 'FactionId', a: 'FactionId', b: 'FactionId', x: 'FactionId', by: 'FactionId', foe: 'FactionId',
  victim: 'FactionId', aggressor: 'FactionId', extra: 'FactionId | null', fs: 'FactionId[]', who: 'FactionId[]',
  p: 'Province', t: 'Province',
  u: 'Army', vs: 'Army', mix: 'Mix', own: 'Mix', base: 'Mix', weights: 'Record<Kind, number>',
  i: 'ProvIndex', j: 'ProvIndex', idx: 'ProvIndex', from: 'ProvIndex', to: 'ProvIndex | null', where: 'ProvIndex | null',
  at: 'ProvIndex', around: 'ProvIndex', first: 'ProvIndex | null', exclude: 'ProvIndex | null', attacked: 'ProvIndex[]',
  k: 'Kind', kind: 'Kind', c: 'Card', h: 'Card', offer: 'Card[]', cards: 'Card[]', m: 'March',
  n: 'number', q: 'number', w: 'number', v: 'number', d: 'number', depth: 'Record<ProvIndex, number>', men: 'number',
  budget: 'number', gold: 'number', rate: 'number', loss: 'number', land: 'number', free: 'number', id: 'number',
  att: 'number', def: 'number', A: 'number', D: 'number', bo: 'Record<string, number> | null', drop: 'number',
  start: 'boolean', quiet: 'boolean', defending: 'boolean',
  type: 'string', text: 'string', name: 'string', role: 'string', side: 'string', style: 'string', str: 'string',
  atk: 'Attacker[]', lastTaker: 'Record<FactionId, FactionId>', fled: 'Record<ProvIndex, unknown>',
  r: 'RetreatOption', ev: 'GameEvent', data: 'GameData', opts: 'Record<string, unknown>', arr: 'T[]',
};
const OVERRIDES = {
  addArmy: { a: 'Army', b: 'Army' }, subArmy: { a: 'Army', b: 'Army' },
  clamp: { a: 'number', b: 'number' }, randInt: { a: 'number', b: 'number' }, pairKey: {},
  disband: { a: 'Attacker' }, sendHome: { a: 'Attacker' }, endSchism: { a: 'GameEvent' },
  cardTurns: { t: 'string' }, cardPct: { x: 'number' }, men: { n: 'number', w: 'string' },
  merge: { t: 'Province' }, wall: { t: 'Province' }, infect: { id: 'number' }, marchById: { id: 'number' },
  pickCard: { k: 'number', drop: 'number' }, discardCard: { i: 'number' }, playCard: { i: 'number' },
  troopsCard: { c: 'Card' }, newGame: { opts: 'GameOptions' }, blendMix: { w: 'number' },
  balPartner: { x: 'FactionId' }, deserialize: { str: 'string' },
};

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts') && f !== 'types.ts' && f !== 'index.ts').map((f) => DIR + f)
  .concat(fs.readdirSync(`${DIR}ai`).filter((f) => f.endsWith('.ts')).map((f) => `${DIR}ai/${f}`));
const TYPES = ['GameState', 'Faction', 'Pending', 'FactionId', 'Province', 'Army', 'Mix', 'Kind', 'ProvIndex', 'Card', 'March',
  'Attacker', 'RetreatOption', 'GameEvent', 'GameData', 'GameOptions'];

for (const file of files) {
  let src = fs.readFileSync(file, 'utf8');
  const ast = parser.parse(src, { sourceType: 'module', plugins: ['typescript'] });
  const edits = []; // [pos, text]
  const used = new Set();
  traverse(ast, {
    FunctionDeclaration(p) {
      if (!p.parentPath.isExportNamedDeclaration()) return;
      const fn = p.node.id.name;
      const ov = OVERRIDES[fn] || {};
      let generic = false;
      for (const prm of p.node.params) {
        if (prm.type !== 'Identifier' || prm.typeAnnotation) continue;
        const t = ov[prm.name] || BY_NAME[prm.name];
        if (!t) { console.warn(`no type for ${fn}(${prm.name}) in ${path.basename(file)}`); continue; }
        if (t.includes('T[]')) generic = true;
        edits.push([prm.end, `: ${t}`]);
        for (const ty of TYPES) if (new RegExp(`\\b${ty}\\b`).test(t)) used.add(ty);
      }
      if (generic) edits.push([p.node.id.end, '<T>']);
    },
  });
  edits.sort((x, y) => y[0] - x[0]).forEach(([pos, text]) => { src = src.slice(0, pos) + text + src.slice(pos); });
  if (used.size) {
    const rel = path.relative(path.dirname(file), `${DIR}types.ts`).replace(/^(?!\.)/, './');
    const imp = `import type { ${[...used].sort().join(', ')} } from '${rel}';\n`;
    // after the header comment and existing imports
    const lines = src.split('\n');
    let at = 0;
    while (at < lines.length && (lines[at].startsWith('//') || lines[at].startsWith('import '))) at++;
    lines.splice(at, 0, imp.trimEnd());
    src = lines.join('\n');
  }
  fs.writeFileSync(file, src);
}
