// One-off codemod: splits index.html's inline game script (one closure) into ES modules under src/ui/,
// and its stylesheet into src/styles/game.css.
// Every top-level declaration keeps its exact source text (comments included); `var X =` at the top level
// becomes `export const X =` and functions gain `export`. Imports come from Babel's scope analysis.
// The REC telemetry module, its calls and the "Share my games" option are dropped.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '../../');
const R = ROOT + 'node_modules/';
const parser = require(R + '@babel/parser');
const traverse = require(R + '@babel/traverse').default;
const OUT = ROOT + 'src/ui/';

const html = fs.readFileSync(ROOT + 'index.html', 'utf8');
const lines = html.split('\n');
const OPEN = 'window.startGame = function () {';
const scriptStartLine = lines.indexOf(OPEN) + 1; // 1-based line of OPEN
const scriptEndLine = lines.lastIndexOf('</script>') + 1;
const src = lines.slice(scriptStartLine - 1, scriptEndLine - 1).join('\n') + '\n';
const ast = parser.parse(src, { sourceType: 'script', startLine: scriptStartLine });

// [first line in index.html, module, one-line description]
const MAP = [
  [555, 'core', 'The engine, the data, and the page state every part of the UI shares.'],
  [561, 'format', 'Text helpers: escaping, numbers, faction chips and explanation tips.'],
  [599, 'sound', 'Small synthesised sound effects; nothing is downloaded.'],
  [645, 'saves', 'Saved games in localStorage (edf-saves, edf-save-*), and picking a live game up again.'],
  [711, 'past', 'Past games: one record per finished game, kept in this browser (edf-past).'],
  [772, 'map/map', 'The map: provinces, badges, labels, arrows, hover and clicks.'],
  [816, 'map/zoom', 'Map zoom and pan: pinch, drag, wheel, buttons, keys, and gliding between views.'],
  [923, 'map/map', null],
  [1024, 'format', null],
  [1032, 'map/map', null],
  [1049, 'panes/standings', 'The Standings tab.'],
  [1084, 'panes/chronicle', 'The Chronicle tab, and the list of a turn as it is played back.'],
  [1124, 'panes/diplomacy', 'The Diplomacy tab and the proposals waiting for an answer.'],
  [1202, 'panes/command', 'The Command tab: your orders, the victory meter, and events under way.'],
  [1271, 'panes/provinces', 'The Provinces tab.'],
  [1291, 'recruit', 'The Raise troops dialog, and holding − or + to keep counting.'],
  [1468, 'map/orders', 'The card on the map: a province, an army being drawn up to move, battles and reports.'],
  [1707, 'cards', 'Fortune cards: the Cards tab, the card picker and the cards won this turn.'],
  [1878, 'rules', 'The Rules dialog.'],
  [1886, 'events', 'Events: the ones under way, the choice of pope, and the dialog when they begin.'],
  [1938, 'rules', null],
  [2115, 'actions', 'Clicks and changes in the side pane and the card on the map.'],
  [2227, 'chart', 'The Provinces held chart.'],
  [2285, 'news', 'The news under the map, and new wars flashed over it.'],
  [2324, 'frame', 'Drawing the whole page: the tabs, the pane, the map and the header.'],
  [2368, 'turn', 'Driving the game: watching the computer, new games and ending turns.'],
  [2478, 'replay', 'The turn played back battle by battle on the map.'],
  [2645, 'tips', 'Explanations on hover or tap.'],
  [2676, null, null], // REC telemetry: dropped
  [2791, 'main', null],
];
const moduleOf = (line) => {
  let m;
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

const lineEnd = (pos) => {
  const i = src.indexOf('\n', pos);
  return i < 0 ? src.length : i + 1;
};
let prev = lineEnd(fnPath.node.body.start);
const stmts = [];
for (const s of body) {
  const end = lineEnd(s.end);
  const text = src.slice(prev, end);
  const textStart = prev;
  prev = end;
  // The trailing `init();` call is replaced by main.ts calling init().
  if (s.type === 'ExpressionStatement' && s.expression.type === 'CallExpression' && s.expression.callee.name === 'init') continue;
  const mod = moduleOf(s.loc.start.line);
  if (mod === null) continue;
  const names =
    s.type === 'FunctionDeclaration' ? [s.id.name] : s.type === 'VariableDeclaration' ? s.declarations.map((d) => d.id.name) : [];
  stmts.push({ s, text, textStart, mod, names, uses: new Set() });
}
const owner = {};
for (const st of stmts) for (const n of st.names) owner[n] = st.mod;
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

// Telemetry lines inside kept statements.
const DROP = [
  /^\s*REC\.(start|end)\([^;]*\);\n/gm,
  /^\s*try \{ if \(localStorage\.getItem\('edf-record'\)[^\n]*\n/gm,
  /^\s*try \{ \$\('recChk'\)[^\n]*\n/gm,
  /^\s*\$\('recChk'\)\.onchange[^\n]*\n/gm,
];
// The only two top-level bindings ever reassigned become mutations of the one object.
const FIX = [
  [/^(\s*)PAINT = \{ G: G, by: by, re: /m, '$1Object.assign(PAINT, { G: G, by: by, re: '],
  [/(Object\.assign\(PAINT, [^\n]*\) \};)/, (m) => m.replace(/\) \};$/, ') });')],
  [/provEls = Array\.prototype\.slice\.call\(svg\.querySelectorAll\('\.prov'\)\);/, "provEls.splice(0, provEls.length, ...Array.prototype.slice.call(svg.querySelectorAll('.prov')));"],
];

const mods = {};
for (const st of stmts) {
  const m = (mods[st.mod] = mods[st.mod] || { parts: [], uses: new Set(), names: new Set() });
  st.uses.forEach((u) => m.uses.add(u));
  st.names.forEach((n) => m.names.add(n));
  let t = st.text;
  const off = st.s.start - st.textStart;
  const head = t.slice(0, off);
  let rest = t.slice(off);
  if (st.mod === 'main') {
    // init() stays a plain function; main.ts exports it.
    if (st.s.type === 'FunctionDeclaration') rest = 'export ' + rest;
  } else if (st.s.type === 'FunctionDeclaration') rest = 'export ' + rest;
  else if (st.s.type === 'VariableDeclaration')
    rest = rest.replace(/^var /, st.s.declarations.every((d) => d.init) ? 'export const ' : 'export let ');
  t = head + rest;
  for (const re of DROP) t = t.replace(re, '');
  for (const [re, to] of FIX) t = t.replace(re, to);
  m.parts.push(t);
}

const dedent = (t) =>
  t
    .split('\n')
    .map((l) => (l.startsWith('  ') ? l.slice(2) : l))
    .join('\n');
const rel = (from, to) => {
  let r = path.relative(path.dirname(OUT + from), to.startsWith('/') ? ROOT + to.slice(1) : OUT + to);
  if (!r.startsWith('.')) r = './' + r;
  return r + '.ts';
};
const desc = {};
for (const [, mod, d] of MAP) if (d) desc[mod] = d;

for (const [mod, m] of Object.entries(mods)) {
  const byMod = {};
  [...m.uses]
    .filter((u) => !m.names.has(u) && owner[u] && owner[u] !== mod)
    .sort()
    .forEach((u) => {
      (byMod[owner[u]] = byMod[owner[u]] || []).push(u);
    });
  let text = dedent(m.parts.join(''))
    .replace(/^\s*\n/, '')
    .replace(/\s*$/, '\n');
  text = text.replace(/^\/\/ -{3,} .* -{3,}\n/gm, '');
  const imports = [];
  // The old page globals, now modules.
  if (/\bEDATA\b/.test(text)) imports.push(`import EDATA from '${rel(mod, '/src/data/index')}';`);
  if (/\bEENGINE\b/.test(text)) imports.push(`import EENGINE from '${rel(mod, '/src/engine/index')}';`);
  if (/\bEGEO\b/.test(text)) imports.push(`import EGEO from '${rel(mod, '/src/data/geometry')}';`);
  for (const o of Object.keys(byMod).sort()) imports.push(`import { ${byMod[o].join(', ')} } from '${rel(mod, o)}';`);
  const header =
    mod === 'main'
      ? "// Starts the page: fills the menus, builds the map, wires every control, and picks up a live game or starts one.\nimport '@fontsource/im-fell-english-sc';\nimport '@fontsource/alegreya-sans/400.css';\nimport '@fontsource/alegreya-sans/400-italic.css';\nimport '@fontsource/alegreya-sans/500.css';\nimport '@fontsource/alegreya-sans/700.css';\nimport '../styles/game.css';\n"
      : `// ${desc[mod]}\n`;
  if (mod === 'main') text += '\ninit();\n';
  const file = OUT + mod + '.ts';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '// @ts-nocheck: typed in a later pass\n' + header + (imports.length ? imports.join('\n') + '\n\n' : '\n') + text);
  console.log(mod.padEnd(18), String(text.split('\n').length).padStart(5), 'lines', String(m.names.size).padStart(3), 'names');
}

// The stylesheet, less the rules for the dropped "Share my games" option.
const cssStart = lines.indexOf('<style>'),
  cssEnd = lines.indexOf('</style>');
const css = lines
  .slice(cssStart + 1, cssEnd)
  .filter((l) => !/label\.recopt/.test(l))
  .join('\n');
fs.mkdirSync(ROOT + 'src/styles', { recursive: true });
fs.writeFileSync(ROOT + 'src/styles/game.css', css + '\n');

// The page: the markup alone, with one module script.
const markupStart = lines.indexOf('</style>') + 1,
  markupEnd = lines.indexOf('<script type="module" src="/src/legacy-bridge.ts"></script>');
const markup = lines
  .slice(markupStart, markupEnd)
  .filter((l) => !/class="recopt"/.test(l))
  .join('\n');
const headLines = lines.slice(0, cssStart).filter((l) => !/fonts\.googleapis/.test(l));
fs.writeFileSync(ROOT + 'index.html', headLines.join('\n') + '\n' + markup.replace(/\s*$/, '\n') + '<script type="module" src="/src/ui/main.ts"></script>\n</body></html>\n');
