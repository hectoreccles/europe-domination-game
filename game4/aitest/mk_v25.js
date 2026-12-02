// Version 25: in a Varied game the court dealt the classic play is Charlemagne, and gets the Version 24 upgrades.
// A Feudal game is unchanged. Patches engine.js and index.html in place.
var fs = require('fs');
function patch(P, pairs) {
  var s = fs.readFileSync(P, 'utf8');
  pairs.forEach(function (ab) { var n = s.split(ab[0]).length - 1; if (n !== 1) throw new Error(P + ' match ' + n + ': ' + ab[0].slice(0, 80)); s = s.replace(ab[0], function () { return ab[1]; }); });
  return s;
}
var e = patch('engine.js', [
  ["  // Play styles for the computer courts. Feudal is the classic play (no brain: the BRAIN defaults). Cunning is each court's\n  // trained brain. The others are hand-made changes to the defaults. Varied deals a style to every court at the start.\n  var STYLES = {\n    feudal: null,\n",
   "  // Play styles for the computer courts. Feudal is the classic play (no brain: the BRAIN defaults). Cunning is each court's\n  // trained brain. The others are hand-made changes to the defaults. Varied deals a style to every court at the start.\n  // Charlemagne, dealt only in Varied, is the classic play with the Version 24 upgrades (see aiv).\n  var STYLES = {\n    feudal: null,\n    charlemagne: null,\n"],
  ["var STYLE_IDS = ['feudal', 'cunning',", "var STYLE_IDS = ['charlemagne', 'cunning',"],
  ["      if (G.style !== 'varied' || !F.style) F.style = G.style === 'varied' ? 'feudal' : G.style || 'feudal';\n",
   "      if (G.style !== 'varied' || !F.style) F.style = G.style === 'varied' ? 'charlemagne' : G.style || 'feudal';\n      if (G.style === 'varied' && F.style === 'feudal') F.style = 'charlemagne';   // Varied saves from before Version 25\n"],
  ["  // The computer's upgrades of Version 24, for every court with a style other than Feudal:\n",
   "  // The computer's upgrades of Version 24, for every court with a style other than Feudal (so Charlemagne too, from Version 25):\n"]
]);
var h = patch('index.html', [
  ["VERSION = 24;", "VERSION = 25;"],
  ["Varied: every court is dealt a style of its own: Feudal, Cunning, Turtle, Napoleon, Frederick or Machiavelli.\" data-tip=\"How the computer courts play. Feudal is the classic computer. Cunning: every court plays the strategy it taught itself. Varied: every court is dealt a style of its own: Feudal, Cunning,",
   "Varied: every court is dealt a style of its own: Charlemagne, Cunning, Turtle, Napoleon, Frederick or Machiavelli.\" data-tip=\"How the computer courts play. Feudal is the classic computer. Cunning: every court plays the strategy it taught itself. Varied: every court is dealt a style of its own: Charlemagne, Cunning,"],
  ["var STYLE_NAME = { feudal: 'Feudal', ", "var STYLE_NAME = { feudal: 'Feudal', charlemagne: 'Charlemagne', "],
  ["var STYLE_TAG = { feudal: 'the classic court', ", "var STYLE_TAG = { feudal: 'the classic court', charlemagne: 'a great standing army', "],
  ["      '<li><b>Feudal</b> and <b>Cunning</b>, as above.</li>' +\n",
   "      '<li><b>Charlemagne</b>: the Feudal way of war, with a large standing army, wars of choice once the rebel land runs out and alliances of convenience, but planned like the styles below.</li>' +\n      '<li><b>Cunning</b>, as above.</li>' +\n"],
  ["Every style but Feudal spends gold it has no other use for on more men. These styles also plan",
   "Every style but Charlemagne spends gold it has no other use for on more men. All of them, Charlemagne included, also plan"],
  ["Diplomacy shows who plays which.</li></ul>", "Diplomacy shows who plays which. Varied has no Feudal courts.</li></ul>"]
]);
if (h.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync('engine.js', e); fs.writeFileSync('index.html', h);
console.log('engine.js and index.html are Version 25');
