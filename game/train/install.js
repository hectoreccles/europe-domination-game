// Writes trained brains into engine.js for the Cunning level.
//   node install.js brains.json [engineFile]
// brains.json maps each faction to a brain (a brain.json from a run); a single brain without faction keys is used for all.
var fs = require('fs'), path = require('path');
var src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
var file = process.argv[3] || path.join(__dirname, '..', 'engine.js'), s = fs.readFileSync(file, 'utf8');
var ALL = ['english', 'french', 'hre', 'italians', 'spanish', 'danes', 'polish', 'byzantines', 'turks', 'egyptians', 'almohads'];
var map = {};
ALL.forEach(function (f) { map[f] = src[f] || (src.attackOdds != null ? src : null); if (!map[f]) throw new Error('no brain for ' + f); });
var body = '{\n' + ALL.map(function (f) { return '    ' + f + ': ' + JSON.stringify(map[f]); }).join(',\n') + '\n  }';
var a = s.indexOf('/*TRAINED*/'), b = s.indexOf('/*END*/');
if (a < 0 || b < a) throw new Error('no TRAINED block in ' + file);
s = s.slice(0, a + 11) + body + s.slice(b);
fs.writeFileSync(file, s);
console.log('installed brains for ' + ALL.length + ' factions into ' + file);
