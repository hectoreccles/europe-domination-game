// Trial engine engine_t58.js from engine_t57.js: what if a fallen king did not end his realm? (a what-if, to size the lever)
//   succ 1   a computer court whose king falls crowns a new one in its strongest province instead of breaking apart
//   succ 2   the same for every power, the player too
var fs = require('fs'), e = fs.readFileSync('aitest/engine_t57.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("    kStay: 0, kGuard: 0, kNear: 0, kCall: 0,", "    kStay: 0, kGuard: 0, kNear: 0, kCall: 0, succ: 0,");
qe("    ruin(G, f, by, around);\n    return false;",
  "    if (CFG.succ === 2 || CFG.succ === 1 && f !== G.player) {\n" +
  "      var heir = null; G.provinces.forEach(function (q) { if (q.owner === f && q.i !== around && q.i !== exclude && (!heir || q.men > heir.men)) heir = q; });\n" +
  "      if (heir) { heir.u.lead = 1; syncMen(heir); F.successions = (F.successions || 0) + 1; log(G, 'escape', name + ' fell at ' + G.provinces[around].name + '. A new ruler was crowned at ' + heir.name + '.', [f], heir.i); return true; }\n" +
  "    }\n" +
  "    ruin(G, f, by, around);\n    return false;");
fs.writeFileSync('aitest/engine_t58.js', e);
console.log('engine_t58 built');
