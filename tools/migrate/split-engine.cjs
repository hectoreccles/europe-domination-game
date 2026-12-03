// One-off codemod: splits legacy/engine.js (one closure) into ES modules under src/engine/.
// Every top-level declaration keeps its exact source text (comments included); only `var X =` at the
// top level becomes `export const X =` (none is ever reassigned) and functions gain `export`.
// Imports are derived from Babel's scope analysis.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../../');
const R = ROOT + 'node_modules/';
const parser = require(R + '@babel/parser');
const traverse = require(R + '@babel/traverse').default;
const src = fs.readFileSync(ROOT + 'legacy/engine.js', 'utf8');
const ast = parser.parse(src, { sourceType: 'script' });
const OUT = ROOT + 'src/engine/';

// [first line, module, one-line description]
const MAP = [
  [5, 'config', 'Rules constants: every tunable number of the game.'],
  [170, 'ai/brains', 'Computer court personalities: trained weights, styles and genes.'],
  [293, 'config', null],
  [298, 'army', 'Troop kinds, matchups, and arithmetic on armies (a map of kind to count).'],
  [382, 'util', 'Seeded random numbers and small helpers.'],
  [401, 'setup', 'Starting a new game from the map data.'],
  [472, 'power', 'The balance of power: the leading court, alarm, and coalitions against it.'],
  [548, 'queries', 'Read-only questions about the state: strength, income, costs, relations.'],
  [655, 'diplomacy', 'Wars, peace, alliances, and whether a court accepts them.'],
  [808, 'orders', 'Attack orders and the armies held back by them.'],
  [837, 'marches', 'Marches: armies moving along roads over several turns.'],
  [891, 'combat', 'Battle odds, fighting, and casualties.'],
  [942, 'leaders', 'Rulers in the field: capture, escape, and disbanding.'],
  [1006, 'resolve', "Resolving a turn's orders: battles, sieges and retreats."],
  [1267, 'cards', 'Fortune cards: drawing, holding, playing and their effects.'],
  [1747, 'events', 'Random events: plague, schism, raiders, famine and unrest.'],
  [1997, 'save', 'Saving and loading games, with migrations for older saves.'],
  [2019, 'victory', 'Dominance, claiming victory and eliminating courts.'],
  [2064, 'actions', 'Spending: developing provinces, unit quality, and raising troops.'],
  [2127, 'turn', "The turn cycle: start of turn, end of turn, and the player's battle decisions."],
  [2294, 'ai/assess', 'How a computer court sizes up threats, garrisons and targets.'],
  [2402, 'ai/diplomacy', "Computer courts' diplomacy."],
  [2505, 'ai/spend', "Computer courts' spending."],
  [2639, 'ai/military', "Computer courts' attack and defence orders."],
  [2857, 'ai/lookahead', 'Two-turn lookahead: testing plan variants against predicted replies.'],
];
const moduleOf = (line) => {
  let m = null;
  for (const [l, mod] of MAP) if (line >= l) m = mod;
  return m;
};

let fnPath;
traverse(ast, {
  FunctionExpression(p) {
    if (!fnPath) {
      fnPath = p;
      p.stop();
    }
  },
});
const body = fnPath.node.body.body;
const closure = fnPath.scope;

// Statement texts, each from the end of the previous statement's line to the end of its own last line.
const lineEnd = (pos) => {
  const i = src.indexOf('\n', pos);
  return i < 0 ? src.length : i + 1;
};
let prev = lineEnd(fnPath.node.body.start); // after "var EENGINE = (function () {"
const stmts = body.map((s) => {
  const end = lineEnd(s.end);
  const text = src.slice(prev, end);
  const textStart = prev;
  prev = end;
  const names =
    s.type === 'FunctionDeclaration' ? [s.id.name] : s.type === 'VariableDeclaration' ? s.declarations.map((d) => d.id.name) : [];
  return {
    s,
    text,
    textStart,
    line: s.loc.start.line,
    mod: s.type === 'ReturnStatement' ? 'index' : moduleOf(s.loc.start.line),
    names,
    uses: new Set(),
  };
});
const owner = {};
stmts.forEach((st) =>
  st.names.forEach((n) => {
    owner[n] = st.mod;
  }),
);
const stmtAt = (pos) => stmts.find((st) => pos >= st.s.start && pos < st.s.end);

traverse(ast, {
  Identifier(p) {
    if (!p.isReferencedIdentifier()) return;
    const b = p.scope.getBinding(p.node.name);
    if (!b || b.scope !== closure) return;
    const st = stmtAt(p.node.start);
    if (st) st.uses.add(p.node.name);
  },
});

// Assemble modules.
const mods = {};
for (const st of stmts) {
  const m = (mods[st.mod] = mods[st.mod] || { parts: [], uses: new Set(), names: new Set() });
  st.uses.forEach((u) => m.uses.add(u));
  st.names.forEach((n) => m.names.add(n));
  let t = st.text;
  const off = st.s.start - st.textStart; // where the statement itself begins inside t
  const head = t.slice(0, off),
    rest = t.slice(off);
  if (st.mod === 'index') {
    t = head + rest.replace(/^return \{/, 'const EENGINE = {').replace(/\};\s*$/, '};\n');
  } else if (st.s.type === 'FunctionDeclaration') t = head + 'export ' + rest;
  else if (st.s.type === 'VariableDeclaration') t = head + rest.replace(/^var /, 'export const ');
  m.parts.push(t);
}

const dedent = (t) =>
  t
    .split('\n')
    .map((l) => (l.startsWith('  ') ? l.slice(2) : l))
    .join('\n');
const rel = (from, to) => {
  let r = path.relative(path.dirname(OUT + from), OUT + to);
  if (!r.startsWith('.')) r = './' + r;
  return r + '.ts';
};
const desc = {};
MAP.forEach(([, mod, d]) => {
  if (d) desc[mod] = d;
});

for (const [mod, m] of Object.entries(mods)) {
  const byMod = {};
  [...m.uses]
    .filter((u) => !m.names.has(u) && owner[u] && owner[u] !== mod)
    .sort()
    .forEach((u) => {
      (byMod[owner[u]] = byMod[owner[u]] || []).push(u);
    });
  const imports = Object.keys(byMod)
    .sort()
    .map((o) => `import { ${byMod[o].join(', ')} } from '${rel(mod, o)}';`)
    .join('\n');
  let text = dedent(m.parts.join(''))
    .replace(/^\s*\n/, '')
    .replace(/\s*$/, '\n');
  // Section banners ("// ---------- troops ----------") are now the file itself.
  text = text.replace(/^\/\/ -{3,} .* -{3,}\n/gm, '');
  let header;
  if (mod === 'index') {
    header =
      '// Fortunes of War engine: game rules, diplomacy and computer opponents.\n' +
      '// Pure logic with no DOM access, so it runs in the browser and headless (tests, tools).\n' +
      '// EENGINE keeps the shape of the original single-file engine, so callers can use `E.fn(G, ...)`.\n';
    text += '\nexport default EENGINE;\n';
    const all = Object.keys(mods)
      .filter((x) => x !== 'index')
      .sort();
    text += all.map((x) => `export * from '${rel('index', x)}';`).join('\n') + '\n';
  } else header = `// ${desc[mod]}\n`;
  const file = OUT + mod + '.ts';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '// @ts-nocheck: typed in a later pass\n' + header + (imports ? imports + '\n\n' : '\n') + text);
  console.log(
    mod.padEnd(14),
    String(text.split('\n').length).padStart(5),
    'lines',
    m.names.size,
    'names',
    Object.keys(byMod).length,
    'deps',
  );
}
