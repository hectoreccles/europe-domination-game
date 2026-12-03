// Version 24 rules text and version number, in place in index.html.
var fs = require('fs'), P = 'index.html', s = fs.readFileSync(P, 'utf8');
function r(a, b) { var n = s.split(a).length - 1; if (n !== 1) throw new Error('match ' + n + ': ' + a.slice(0, 80)); s = s.replace(a, function () { return b; }); }
r("VERSION = 23;", "VERSION = 24;");
r("the attack declares war as it lands, so every court keeps an eye on the armies next to it.",
  "the attack declares war as it lands, so every court keeps an eye on the armies next to it. A computer court of any style but Feudal that means war gathers its army on the border while still at peace and opens the war with its first attack, with no declaration beforehand; it joins a coalition the same way.");
r("who grow hostile, ally against them and declare coalition wars.",
  "who grow hostile, ally against them and go to war against them together.");
r("Every style but Feudal spends gold it has no other use for on more men.</p>",
  "Every style but Feudal spends gold it has no other use for on more men. These styles also plan their wars in peace and strike without warning, keep bigger garrisons in their most valuable provinces and move men in from next door when one is threatened, and send only the men an attack needs, so that the main army stays together.</p>");
r("It is the only advantage the computer ever gets.</li>",
  "It is the only advantage the computer ever gets. From this level the courts also count you as their most dangerous neighbour: courts of any style but Feudal guard their borders with you as if you might strike at any time.</li>");
r("They play tactics and timed cards at once and keep edicts, swapping out the weakest when their hand is full.",
  "They play tactics and timed cards at once and keep edicts, swapping out the weakest when their hand is full. Courts of any style but Feudal value a card that strengthens the whole army by the size of their army, and a Holy war or Hold the walls by whether they have a war to use it in.");
if (s.indexOf('`') >= 0) throw new Error('backtick in index.html');
fs.writeFileSync(P, s);
console.log('index.html is Version 24');
