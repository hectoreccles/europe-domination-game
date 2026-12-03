// Version 26: the turn replay opens with every army on the road at once (faint arrows), and each army's
// arrow turns bold when its battle comes up, so no army goes back home first. Patches index.html in place.
var fs = require('fs'), P = 'index.html', s = fs.readFileSync(P, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
r("VERSION = 25;", "VERSION = 26;");
r(".arrow.atk { stroke: #b23a2e; } .arrow.mv { stroke: #2f6db5; }",
  ".arrow.atk { stroke: #b23a2e; } .arrow.mv { stroke: #2f6db5; }\n#arrows .faint { opacity: .4; }");
// The arrows: while the turn is played back, every army still on the road is a faint arrow.
r("    if (S.replay) list = S.replay.arrows;\n",
  "    if (S.replay) list = S.replay.road.filter(function (o) { return !S.replay.armies[o.k].gone; }).concat(S.replay.arrows);\n");
r("    list.forEach(function (o) {\n      var a = pos[o.from], b = pos[o.to],",
  "    var hf = '', lf = '';\n    list.forEach(function (o) {\n      if (o.faint) { var h0 = h, l0 = lbl; h = ''; lbl = ''; }\n      var a = pos[o.from], b = pos[o.to],");
r("text x=\"' + lx.toFixed(1) + '\" y=\"' + ly.toFixed(1) + '\">' + o.men + '</text></g>';\n    });\n    $('arrows').innerHTML = h + lbl;",
  "text x=\"' + lx.toFixed(1) + '\" y=\"' + ly.toFixed(1) + '\">' + o.men + '</text></g>';\n      if (o.faint) { hf += h; lf += lbl; h = h0; lbl = l0; }\n    });\n    $('arrows').innerHTML = (hf ? '<g class=\"faint\">' + hf + lf + '</g>' : '') + h + lbl;");
// The start: the map as the orders were carried out, every attacking army already on the road.
r("    var G = S.G, V = { men: G.mid.men.slice(), owner: G.mid.owner.slice() }, armies = {};\n    // Every army starts the replay back in the provinces it set out from, those whose battles are still to come too.\n    var all = [];",
  "    var G = S.G, V = { men: G.mid.men.slice(), owner: G.mid.owner.slice() }, armies = {}, road = [];\n    // Every army set out at the same moment: the replay opens with all of them on the road, as faint arrows,\n    // those whose battles are still to come too. Each turns bold when its battle comes up.\n    var all = [];");
r("      armies[k] = { from: a.from, gone: false };\n      a.from.forEach(function (x) { V.men[x.p] += x.men; });\n",
  "      armies[k] = { from: a.from, gone: false };\n      a.from.forEach(function (x) { road.push({ k: k, f: a.f, from: x.p, to: a.to, men: x.men, atk: true, faint: true, color: G.factions[a.f].color }); });\n");
r("    S.replay = { items: items, i: -1, view: V, armies: armies, arrows: [], ring: null, timer: null, t0: S.t0, speed: speed, wait: false, settled: true };\n    S.tab = 'chronicle';\n    if (window.innerWidth <= 1080) $('mapcard').scrollIntoView({ block: 'start' });   // on one column the map is what to watch\n    renderAll();\n    stepReplay();",
  "    var rp = S.replay = { items: items, i: -1, view: V, armies: armies, road: road, arrows: [], ring: null, timer: null, t0: S.t0, speed: speed, wait: false, settled: true };\n    S.tab = 'chronicle';\n    if (window.innerWidth <= 1080) $('mapcard').scrollIntoView({ block: 'start' });   // on one column the map is what to watch\n    renderAll();\n    if (!road.length) { stepReplay(); return; }\n    drawReplay();\n    rp.timer = setTimeout(function () { if (S.replay === rp) stepReplay(); }, speed * 0.9);");
r("    var a = rp.armies[k];\n    if (!a || a.gone) return;\n    a.gone = true;\n    a.from.forEach(function (x) { rp.view.men[x.p] = Math.max(0, rp.view.men[x.p] - x.men); });\n",
  "    var a = rp.armies[k];\n    if (a) a.gone = true;   // its faint arrow gives way to the battle's\n");
r("    // Whoever set out from a province under attack has left it by now.\n    if (r.type !== 'clash') for (var k in rp.armies) if (rp.armies[k].from.some(function (x) { return x.p === r.where; })) leave(rp, k);\n", "");
r("    for (var k in rp.armies) if (rp.armies[k].from.some(function (x) { return x.p === B.where; })) leave(rp, k);\n", "");
// The opening line, on the map (one column) and at the head of the Chronicle.
r("    if (it) { el.innerHTML = paint(itemText(it)); el.hidden = false; }",
  "    if (it) { el.innerHTML = paint(itemText(it)); el.hidden = false; }\n    else if (rp.i < 0) { el.textContent = OPENING; el.hidden = false; }");
r("  function itemText(it) {", "  var OPENING = 'Every army sets out at the same moment. Each turns bold when its battle comes up.';\n  function itemText(it) {");
r("'<button data-act=\"skip\">Skip</button>') + '</div>' + replayList(rp.items, Math.min(rp.i, rp.items.length - 1), true);",
  "'<button data-act=\"skip\">Skip</button>') + '</div>' + (rp.i < 0 ? '<p class=\"hint\" style=\"margin:0 0 8px\">' + OPENING + '</p>' : replayList(rp.items, Math.min(rp.i, rp.items.length - 1), true));");
// Rules.
r("The turn is played back on the map as it goes, about a second a battle,",
  "The turn is played back on the map as it goes. It opens with every army on the road at once, as faint arrows, because they all set out at the same moment; each arrow turns bold when its battle comes up, about a second a battle,");
if (s.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync(P, s);
console.log('index.html is Version 26');
