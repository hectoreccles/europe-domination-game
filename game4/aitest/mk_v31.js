// Version 31: the game record also keeps one document per player, games/<id> (when last seen, version), so the owner
// can list the players and find their games (games/<id>/g has no parent document otherwise). Written once per page
// load, only while Share my games is ticked. Engine unchanged.
//   node aitest/mk_v31.js      (run in game4/, from index_v30.html)
var fs = require('fs'), h = fs.readFileSync('index_v30.html', 'utf8');
function q(a, b) { var n = h.split(a).length - 1; if (n !== 1) throw new Error('page match ' + n + ': ' + a.slice(0, 80)); h = h.replace(a, function () { return b; }); }
q("VERSION = 30;", "VERSION = 31;");
q("user.id().then(function (id) { res(id ? { db: db, id: String(id) } : null); }, function () { res(null); });",
  "user.id().then(function (id) {\n" +
  "            var c = id ? { db: db, id: String(id) } : null;\n" +
  "            if (c && on()) c.db.doc('games/' + c.id).set({ seen: Date.now(), v: VERSION }).catch(function () {});   // so the owner can find this player's games\n" +
  "            res(c);\n" +
  "          }, function () { res(null); });");
q("  function init() {\n    initTips();\n", "  function init() {\n    initTips();\n    try { if (localStorage.getItem('edf-record') !== '0') REC.connect(); } catch (e) { REC.connect(); }\n");
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('index.html', h); fs.writeFileSync('index_v31.html', h);
fs.copyFileSync('engine_v30.js', 'engine_v31.js');
console.log('Version 31 built');
