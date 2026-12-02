// Version 29: the game record (aitest/rec_block.js) and its Menu switch and rules note. Engine unchanged.
var fs = require('fs'), P = 'index.html', s = fs.readFileSync(P, 'utf8'), block = fs.readFileSync('aitest/rec_block.js', 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
r("VERSION = 28;", "VERSION = 29;");
r("  function init() {\n    initTips();\n", block + "  function init() {\n    initTips();\n");
r("    S.G = E.newGame(D, { player: who, difficulty: diff, style: style, manual: !!who, cards: true, cardsAll: true });\n    resetUi(who);\n",
  "    S.G = E.newGame(D, { player: who, difficulty: diff, style: style, manual: !!who, cards: true, cardsAll: true });\n    resetUi(who);\n    REC.start(S.G);\n");
r("    $('style').value = S.G.style || 'feudal';\n    resetUi(who);\n    return true;\n",
  "    $('style').value = S.G.style || 'feudal';\n    resetUi(who);\n    REC.start(S.G);\n    return true;\n");
r("      localStorage.setItem(PAST_KEY, JSON.stringify(list.slice(0, 200)));\n    } catch (e) {}\n  }\n",
  "      localStorage.setItem(PAST_KEY, JSON.stringify(list.slice(0, 200)));\n    } catch (e) {}\n    REC.end(G, r);\n  }\n");
r("        <button id=\"soundBtn\" aria-pressed=\"true\">Sound on</button>\n",
  "        <button id=\"soundBtn\" aria-pressed=\"true\">Sound on</button>\n        <label class=\"recopt\"><input type=\"checkbox\" id=\"recChk\" checked> Share my games<span class=\"qm\" tabindex=\"0\" role=\"button\" aria-label=\"Records each game you play here: the settings, your moves and how your realm stands each turn, and the result. No names. It helps improve the computer courts.\" data-tip=\"Records each game you play here: the settings, your moves and how your realm stands each turn, and the result. No names. It helps improve the computer courts.\">?</span></label>\n");
r("    $('soundBtn').onclick = function () { SFX.toggle(); renderAll(); };\n",
  "    $('soundBtn').onclick = function () { SFX.toggle(); renderAll(); };\n    try { $('recChk').checked = localStorage.getItem('edf-record') !== '0'; } catch (e) {}\n    $('recChk').onchange = function () { try { localStorage.setItem('edf-record', $('recChk').checked ? '1' : '0'); } catch (e) {} if ($('recChk').checked && S.G) REC.start(S.G); };\n");
r("    h += '</table>';\n    return h;\n  }",
  "    h += '</table>';\n    h += '<h3>Game record</h3><p>While <b>Share my games</b> in the Menu is ticked, each game you play here is recorded for the game’s maker: the settings, your moves and how your realm stands each turn, and the result. No names are kept, and only the maker reads the records. They are used to make the computer courts better. Untick it to stop.</p>';\n    return h;\n  }");
if (s.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync(P, s);
console.log('index.html is Version 29');
