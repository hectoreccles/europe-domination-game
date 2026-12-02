// Europe - Domination: static map and faction data.
// Province seats are real longitude / latitude; map geometry lives in geometry.js.

var EDATA = (function () {
  // [id, name, longitude, latitude, wealth]
  var P = [
    // British Isles
    ['scotland', 'Scotland', -4.2, 56.9, 2],
    ['northumbria', 'Northumbria', -1.9, 54.6, 3],
    ['mercia', 'Mercia', -1.3, 52.6, 4],
    ['wessex', 'Wessex', -1.8, 51.1, 5],
    ['wales', 'Wales', -3.7, 52.3, 2],
    ['ireland', 'Ireland', -8.0, 53.2, 2],
    // Scandinavia
    ['norway', 'Norway', 8.6, 58.9, 2],
    ['sweden', 'Sweden', 14.6, 57.6, 3],
    ['denmark', 'Denmark', 9.2, 56.0, 4],
    // France & Low Countries
    ['normandy', 'Normandy', 0.2, 49.1, 4],
    ['brittany', 'Brittany', -2.9, 48.1, 3],
    ['anjou', 'Anjou', -0.4, 47.3, 4],
    ['iledefrance', 'Île de France', 2.4, 48.5, 6],
    ['champagne', 'Champagne', 4.3, 49.0, 5],
    ['flanders', 'Flanders', 3.4, 50.9, 6],
    ['lorraine', 'Lorraine', 6.2, 48.8, 3],
    ['aquitaine', 'Aquitaine', -0.4, 44.9, 5],
    ['toulouse', 'Toulouse', 1.7, 43.7, 4],
    ['burgundy', 'Burgundy', 4.8, 46.8, 4],
    ['provence', 'Provence', 5.9, 43.8, 4],
    ['switzerland', 'Switzerland', 8.0, 46.8, 2],
    // Germany
    ['friesland', 'Friesland', 6.4, 52.7, 3],
    ['saxony', 'Saxony', 10.0, 52.6, 4],
    ['brandenburg', 'Brandenburg', 13.3, 52.6, 3],
    ['pomerania', 'Pomerania', 15.8, 53.8, 2],
    ['prussia', 'Prussia', 20.8, 54.0, 2],
    ['franconia', 'Franconia', 9.6, 50.1, 4],
    ['swabia', 'Swabia', 9.1, 48.4, 4],
    ['bavaria', 'Bavaria', 12.0, 48.6, 4],
    ['bohemia', 'Bohemia', 14.6, 49.9, 4],
    ['silesia', 'Silesia', 17.2, 51.0, 3],
    ['austria', 'Austria', 15.6, 47.7, 4],
    ['tyrolia', 'Tyrolia', 11.3, 46.8, 2],
    // Italy & islands
    ['milan', 'Milan', 9.3, 45.4, 6],
    ['venice', 'Venice', 12.1, 45.7, 7],
    ['genoa', 'Genoa', 8.7, 44.4, 6],
    ['tuscany', 'Tuscany', 11.0, 43.5, 5],
    ['papal', 'Papal States', 13.0, 43.3, 4],
    ['rome', 'Rome', 12.6, 42.0, 5],
    ['naples', 'Naples', 15.4, 40.8, 4],
    ['sicily', 'Sicily', 14.2, 37.5, 4],
    ['sardinia', 'Sardinia', 9.0, 40.0, 2],
    ['corsica', 'Corsica', 9.1, 42.1, 1],
    ['malta', 'Malta', 14.4, 35.9, 1],
    // Iberia
    ['leon', 'León', -5.7, 42.6, 3],
    ['portugal', 'Portugal', -8.1, 40.0, 3],
    ['navarre', 'Navarre', -1.6, 42.7, 2],
    ['aragon', 'Aragon', 0.6, 41.7, 3],
    ['castile', 'Castile', -3.6, 40.4, 4],
    ['valencia', 'Valencia', -0.6, 39.2, 4],
    ['cordoba', 'Córdoba', -4.7, 38.3, 4],
    ['seville', 'Seville', -6.2, 37.4, 4],
    ['granada', 'Granada', -3.2, 37.1, 4],
    // North Africa
    ['morocco', 'Morocco', -5.6, 33.8, 3],
    ['algeria', 'Algeria', 3.0, 35.3, 2],
    ['tunisia', 'Tunisia', 9.6, 34.8, 4],
    ['cyrenaica', 'Cyrenaica', 21.0, 31.6, 1],
    ['egypt', 'Egypt', 31.0, 30.4, 8],
    // Levant & Anatolia
    ['sinai', 'Sinai', 33.6, 30.2, 1],
    ['palestine', 'Palestine', 35.1, 31.6, 4],
    ['arabia', 'Arabia', 37.5, 30.9, 2],
    ['syria', 'Syria', 37.9, 34.0, 4],
    ['tripoli', 'Tripoli', 36.0, 34.4, 3],
    ['antioch', 'Antioch', 36.4, 36.3, 4],
    ['edessa', 'Edessa', 39.2, 37.2, 3],
    ['lesserarmenia', 'Lesser Armenia', 35.3, 37.4, 3],
    ['armenia', 'Armenia', 42.6, 39.8, 2],
    ['georgia', 'Georgia', 43.6, 42.0, 2],
    ['rum', 'Rum', 37.4, 39.7, 3],
    ['anatolia', 'Anatolia', 32.5, 38.4, 3],
    ['trebizond', 'Trebizond', 39.6, 40.6, 3],
    ['nicaea', 'Nicaea', 29.6, 39.8, 4],
    ['constantinople', 'Constantinople', 27.6, 41.4, 8],
    ['greece', 'Greece', 22.4, 39.3, 4],
    ['crete', 'Crete', 24.9, 35.2, 2],
    ['rhodes', 'Rhodes', 28.0, 36.2, 2],
    ['cyprus', 'Cyprus', 33.2, 35.0, 2],
    // Balkans & Danube
    ['croatia', 'Croatia', 16.0, 45.0, 3],
    ['hungary', 'Hungary', 19.5, 47.2, 5],
    ['carpathia', 'Carpathia', 24.2, 46.5, 3],
    ['serbia', 'Serbia', 20.8, 43.6, 3],
    ['wallachia', 'Wallachia', 25.6, 44.6, 3],
    ['bulgaria', 'Bulgaria', 25.2, 42.7, 3],
    ['moldavia', 'Moldavia', 28.2, 47.0, 2],
    // East
    ['poland', 'Poland', 19.5, 52.0, 4],
    ['volhynia', 'Volhynia', 25.5, 51.0, 2],
    ['lithuania', 'Lithuania', 24.8, 54.9, 2],
    ['livonia', 'Livonia', 25.2, 57.2, 2],
    ['novgorod', 'Novgorod', 31.6, 58.0, 3],
    ['smolensk', 'Smolensk', 32.6, 55.0, 2],
    ['chernigov', 'Chernigov', 32.0, 51.8, 2],
    ['kiev', 'Kiev', 30.3, 49.5, 4],
    ['pereyaslavl', 'Pereyaslavl', 35.6, 50.0, 2],
    ['moscovy', 'Moscovy', 38.2, 56.6, 2],
    ['ryazan', 'Ryazan', 40.8, 54.2, 2],
    ['volgabulgaria', 'Volga-Bulgaria', 48.5, 55.2, 2],
    ['khazar', 'Khazar', 43.0, 47.3, 2],
    ['crimea', 'Crimea', 34.2, 45.1, 2]
  ];

  // Land borders, derived from the drawn map by build_geo.js.
  var LAND = [
    'norway-sweden', 'novgorod-moscovy', 'moscovy-volgabulgaria', 'livonia-novgorod', 'moscovy-ryazan', 'ryazan-volgabulgaria',
    'novgorod-smolensk', 'smolensk-moscovy', 'scotland-northumbria', 'livonia-smolensk', 'prussia-livonia', 'smolensk-ryazan',
    'lithuania-livonia', 'lithuania-smolensk', 'prussia-lithuania', 'northumbria-mercia', 'volgabulgaria-khazar', 'mercia-wales',
    'ryazan-khazar', 'pomerania-prussia', 'smolensk-chernigov', 'denmark-saxony', 'chernigov-ryazan', 'brandenburg-pomerania',
    'friesland-saxony', 'saxony-brandenburg', 'chernigov-pereyaslavl', 'pereyaslavl-ryazan', 'lithuania-chernigov', 'wessex-wales',
    'mercia-wessex', 'pomerania-poland', 'prussia-poland', 'volhynia-lithuania', 'volhynia-chernigov', 'prussia-volhynia',
    'flanders-friesland', 'pomerania-silesia', 'silesia-poland', 'pereyaslavl-khazar', 'brandenburg-silesia', 'poland-volhynia',
    'chernigov-kiev', 'volhynia-kiev', 'brandenburg-bohemia', 'bohemia-silesia', 'saxony-franconia', 'friesland-franconia',
    'champagne-flanders', 'champagne-friesland', 'franconia-bohemia', 'normandy-flanders', 'champagne-lorraine', 'lorraine-friesland',
    'lorraine-franconia', 'iledefrance-flanders', 'kiev-pereyaslavl', 'normandy-iledefrance', 'iledefrance-champagne', 'bavaria-bohemia',
    'franconia-bavaria', 'normandy-brittany', 'franconia-swabia', 'brittany-anjou', 'normandy-anjou', 'lorraine-swabia',
    'hungary-poland', 'hungary-volhynia', 'silesia-hungary', 'swabia-bavaria', 'moldavia-volhynia', 'moldavia-kiev',
    'anjou-iledefrance', 'bohemia-austria', 'silesia-austria', 'carpathia-volhynia', 'hungary-carpathia', 'austria-hungary',
    'carpathia-moldavia', 'kiev-crimea', 'pereyaslavl-crimea', 'champagne-burgundy', 'iledefrance-burgundy', 'bavaria-austria',
    'lorraine-burgundy', 'georgia-khazar', 'lorraine-switzerland', 'switzerland-swabia', 'anjou-burgundy', 'burgundy-switzerland',
    'swabia-tyrolia', 'bavaria-tyrolia', 'moldavia-crimea', 'anjou-aquitaine', 'switzerland-tyrolia', 'austria-tyrolia',
    'austria-venice', 'tyrolia-venice', 'aquitaine-burgundy', 'switzerland-milan', 'tyrolia-milan', 'carpathia-wallachia',
    'wallachia-moldavia', 'leon-portugal', 'aquitaine-toulouse', 'toulouse-burgundy', 'austria-croatia', 'croatia-hungary',
    'burgundy-provence', 'provence-switzerland', 'milan-venice', 'switzerland-genoa', 'provence-genoa', 'milan-genoa',
    'venice-croatia', 'hungary-serbia', 'carpathia-serbia', 'leon-navarre', 'toulouse-provence', 'aquitaine-navarre',
    'croatia-serbia', 'serbia-wallachia', 'milan-tuscany', 'venice-tuscany', 'toulouse-navarre', 'genoa-tuscany',
    'tuscany-papal', 'navarre-aragon', 'toulouse-aragon', 'georgia-trebizond', 'armenia-georgia', 'armenia-trebizond',
    'wallachia-bulgaria', 'constantinople-wallachia', 'leon-castile', 'navarre-castile', 'constantinople-bulgaria', 'serbia-bulgaria',
    'rum-nicaea', 'portugal-castile', 'rum-trebizond', 'tuscany-rome', 'papal-rome', 'navarre-valencia',
    'aragon-valencia', 'castile-valencia', 'rome-naples', 'portugal-cordoba', 'castile-cordoba', 'rum-anatolia',
    'anatolia-nicaea', 'greece-serbia', 'greece-bulgaria', 'edessa-trebizond', 'edessa-armenia', 'portugal-seville',
    'cordoba-seville', 'edessa-rum', 'nicaea-constantinople', 'lesserarmenia-rum', 'lesserarmenia-anatolia', 'valencia-cordoba',
    'cordoba-granada', 'valencia-granada', 'edessa-lesserarmenia', 'antioch-lesserarmenia', 'antioch-edessa', 'seville-granada',
    'syria-antioch', 'syria-edessa', 'algeria-tunisia', 'tripoli-antioch', 'syria-tripoli', 'morocco-algeria',
    'arabia-syria', 'palestine-tripoli', 'palestine-syria', 'palestine-arabia', 'sinai-palestine', 'egypt-sinai',
    'tunisia-cyrenaica', 'cyrenaica-egypt', 'sinai-arabia'
  ];

  // Short sea crossings that count as borders (drawn dashed).
  var SEA = [
    'wessex-normandy', 'granada-morocco', 'seville-morocco',
    'denmark-norway', 'denmark-sweden', 'sweden-livonia',
    'ireland-wales', 'ireland-scotland',
    'constantinople-nicaea',
    'genoa-corsica', 'corsica-sardinia', 'naples-sicily', 'sicily-malta', 'sicily-tunisia',
    'greece-crete', 'nicaea-rhodes', 'cyprus-lesserarmenia', 'cyprus-antioch'
  ];

  // [id, name, color, personality]
  // aggression: willingness to start wars. growth: economy vs army focus.
  // tech: priority on unit quality. caution: share of troops kept home. loyalty: chance of honouring alliances.
  // startTech / startMen: head start for small nations. mix: the kinds of troops its starting garrisons are made of.
  // horseArchers: may raise horse archers (the Muslim powers, the Byzantines and the Polish).
  var F = [
    ['english', 'The English', '#c8312b', { aggression: 0.6, growth: 0.45, tech: 0.5, caution: 0.35, loyalty: 0.75, startMen: 0.75, mix: { spear: 0.3, bow: 0.4, maa: 0.15, cav: 0.1, lcav: 0.05 } }],
    ['french', 'The French', '#2a5cb8', { aggression: 0.9, growth: 0.35, tech: 0.4, caution: 0.2, loyalty: 0.6, mix: { spear: 0.3, bow: 0.15, maa: 0.2, cav: 0.3, lcav: 0.05 } }],
    ['hre', 'H.R.E.', '#2b2b2b', { aggression: 0.6, growth: 0.45, tech: 0.45, caution: 0.35, loyalty: 0.7, mix: { spear: 0.35, bow: 0.15, maa: 0.2, cav: 0.25, lcav: 0.05 } }],
    ['italians', 'The Italians', '#3a9a46', { aggression: 0.25, growth: 0.75, tech: 0.6, caution: 0.6, loyalty: 0.85, startTech: 1, startMen: 1.5, mix: { spear: 0.35, bow: 0.3, maa: 0.2, cav: 0.1, lcav: 0.05 } }],
    ['spanish', 'The Spanish', '#e3b921', { aggression: 0.5, growth: 0.45, tech: 0.45, caution: 0.45, loyalty: 0.8, startTech: 1, startMen: 1.4, mix: { spear: 0.3, bow: 0.15, maa: 0.15, cav: 0.2, lcav: 0.2 } }],
    ['danes', 'The Danes', '#e57fb0', { aggression: 0.35, growth: 0.5, tech: 0.5, caution: 0.55, loyalty: 0.85, startMen: 1.8, mix: { spear: 0.4, bow: 0.2, maa: 0.3, cav: 0.05, lcav: 0.05 } }],
    ['polish', 'The Polish', '#e8735f', { aggression: 0.3, growth: 0.5, tech: 0.5, caution: 0.6, loyalty: 0.9, startMen: 1.4, horseArchers: true, mix: { spear: 0.35, bow: 0.15, maa: 0.15, cav: 0.2, lcav: 0.1, harch: 0.05 } }],
    ['byzantines', 'The Byzantines', '#7a3fa6', { aggression: 0.3, growth: 0.6, tech: 0.55, caution: 0.55, loyalty: 0.75, horseArchers: true, mix: { spear: 0.3, bow: 0.2, maa: 0.15, cav: 0.15, lcav: 0.1, harch: 0.1 } }],
    ['turks', 'The Turks', '#1f5e3a', { aggression: 0.85, growth: 0.3, tech: 0.35, caution: 0.25, loyalty: 0.5, startTech: 1, startMen: 1.6, horseArchers: true, mix: { spear: 0.2, bow: 0.1, maa: 0.1, cav: 0.1, lcav: 0.2, harch: 0.3 } }],
    ['egyptians', 'The Egyptians', '#c9a25a', { aggression: 0.55, growth: 0.5, tech: 0.45, caution: 0.4, loyalty: 0.7, horseArchers: true, mix: { spear: 0.3, bow: 0.2, maa: 0.15, cav: 0.1, lcav: 0.1, harch: 0.15 } }],
    ['almohads', 'The Almohads', '#7d1f22', { aggression: 0.65, growth: 0.45, tech: 0.4, caution: 0.35, loyalty: 0.65, horseArchers: true, mix: { spear: 0.3, bow: 0.15, maa: 0.1, cav: 0.1, lcav: 0.25, harch: 0.1 } }]
  ];

  var START = {
    english: ['wessex', 'mercia', 'northumbria', 'normandy'],
    french: ['iledefrance', 'champagne', 'anjou', 'aquitaine', 'toulouse', 'flanders'],
    hre: ['saxony', 'franconia', 'swabia', 'bavaria', 'friesland', 'lorraine', 'austria', 'bohemia', 'tyrolia'],
    italians: ['venice', 'genoa'],
    spanish: ['castile', 'leon'],
    danes: ['denmark'],
    polish: ['poland', 'silesia'],
    byzantines: ['constantinople', 'greece', 'nicaea', 'trebizond', 'anatolia', 'rhodes', 'cyprus', 'bulgaria'],
    turks: ['rum', 'lesserarmenia', 'edessa'],
    egyptians: ['egypt', 'sinai', 'palestine', 'syria', 'antioch', 'arabia'],
    almohads: ['morocco', 'algeria', 'tunisia', 'cordoba', 'granada', 'seville', 'valencia']
  };

  // Each court's leader, who starts in its first province.
  var LEADERS = {
    english: 'William the Conqueror', french: 'Philip Augustus', hre: 'Frederick Barbarossa', italians: 'Enrico Dandolo',
    spanish: 'El Cid', danes: 'Valdemar the Great', polish: 'Bolesław Wrymouth', byzantines: 'Alexios Komnenos',
    turks: 'Kilij Arslan', egyptians: 'Saladin', almohads: 'Yaqub al-Mansur'
  };

  // Historic grudges and friendships at the start (symmetric).
  var RELATIONS = [
    ['english', 'french', -30], ['spanish', 'almohads', -40], ['byzantines', 'turks', -40],
    ['egyptians', 'turks', 0], ['hre', 'italians', -20], ['hre', 'polish', -15], ['hre', 'danes', -10],
    ['hre', 'french', -10], ['byzantines', 'italians', 10], ['english', 'hre', 10], ['polish', 'hre', 0],
    ['egyptians', 'byzantines', -10], ['spanish', 'french', 10]
  ];

  // Listed easiest first; the page shows them in this order. The numbers are the honest bot’s win rates
  // (strong, then decent) over 60 games each on Hard in version 38. The Danes and Polish are rated Hard
  // on the players’ experience: slow, exposed starts that the bot handles better than people do.
  var RATINGS = {
    egyptians: ['easy', 'A rich, remote corner with room to grow before anyone can reach you. Almost never destroyed.', 100, 77],
    byzantines: ['easy', 'Large and wealthy from the start, though ringed by rivals.', 100, 63],
    french: ['easy', 'A rich heartland and a strong opening army bring some of the fastest wins, but there are neighbours on every side.', 97, 63],
    almohads: ['easy', 'Two continents of rebel land to take first, with the Spanish as the only early rival.', 100, 60],
    english: ['medium', 'Safe on the island while you build, but with a small army to begin with; then across the sea into a crowded France.', 97, 58],
    italians: ['medium', 'Wealthy but small, squeezed between the Empire, the French and the Byzantines. A larger, better army at the start helps you hold on.', 91, 57],
    hre: ['medium', 'Central and strong, but bordered by almost everyone, so coalitions form fast. Quick for a strong player, a grind otherwise.', 97, 43],
    polish: ['hard', 'Rebel land to the east, but open plains with few natural defences. Slow to get going.', 93, 43],
    danes: ['hard', 'Small and poor at the edge of the map. The slowest road to victory, and often overrun before it gets started.', 67, 37],
    spanish: ['hard', 'Caught between the Almohads and the French from turn one. Often crushed early, though a strong player gets clear more often than not.', 63, 27],
    turks: ['hard', 'A strong army but poor provinces, hemmed in by the Byzantines. Destroyed in more than half of all games: the hardest start.', 57, 20]
  };


  return { provinces: P, land: LAND, sea: SEA, factions: F, start: START, relations: RELATIONS, ratings: RATINGS, leaders: LEADERS };
})();

if (typeof module !== 'undefined') module.exports = EDATA;
