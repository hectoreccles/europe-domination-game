// Fix for the guard probe: gprobe must not fill the balance-rival cache (G._bal) early, or games change.
var fs = require('fs'), e = fs.readFileSync('aitest/engine_gp.js', 'utf8');
function qe(a, b) { var n = e.split(a).length - 1; if (n !== 1) throw new Error('engine match ' + n + ': ' + a.slice(0, 80)); e = e.replace(a, function () { return b; }); }
qe("  function gprobe(G) {\n    G.order.forEach(", "  function gprobe(G) {\n    var hadBal = '_bal' in G, bal0 = G._bal;\n    G.order.forEach(");
qe("        else add('q_' + cause, p.men, ex);\n      });\n    });\n  }\n", "        else add('q_' + cause, p.men, ex);\n      });\n    });\n    if (hadBal) G._bal = bal0; else delete G._bal;\n  }\n");
fs.writeFileSync('aitest/engine_gp.js', e);
console.log('gprobe fixed');
