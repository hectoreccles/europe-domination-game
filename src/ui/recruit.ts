// @ts-nocheck: typed as each part moves to Preact
// The Raise troops dialog, and holding − or + to keep counting.
import { $, E, S } from './core.ts';
import { esc, menText } from './format.ts';
import { renderAll } from './frame.ts';
import { moveStep, refreshMove } from './map/orders.ts';
import { SFX } from './sound.ts';

// One overlay: pick a ready-made mix and a number of men, or set each kind in the table yourself.
// The presets are the computer's own mixes (E.presetMix), so the player buys the way the courts do.
export const MIX_NAME = { offensive: 'Offensive', balanced: 'Balanced', defensive: 'Defensive', custom: 'By kind' };
export const MIX_BLURB = {
  offensive: 'Knights and men-at-arms, to take land.',
  balanced: 'Your court’s usual mix.',
  defensive: 'Spearmen and archers, to hold it.',
  custom: 'Set each kind in the table.',
};
export function mixSplit(mix) {
  var tot = 0,
    ks = Object.keys(mix).filter(function (k) {
      return mix[k] > 0;
    });
  ks.forEach(function (k) {
    tot += mix[k];
  });
  ks.sort(function (a, b) {
    return mix[b] - mix[a];
  });
  return ks
    .slice(0, 3)
    .map(function (k) {
      return Math.round((mix[k] / tot) * 100) + '% ' + E.UNITS[k].name.toLowerCase();
    })
    .join(' · ');
}
export function fillRecruit() {
  var R = S.rec,
    G = S.G,
    F = G.factions[G.player];
  if (R.mode !== 'custom') R.u = E.planMix(F, E.presetMix(G, G.player, R.mode), R.n, Infinity).u;
}
// The most men of a mix the treasury pays for.
export function maxMen(G, me, mode) {
  var F = G.factions[me],
    mx = E.presetMix(G, me, mode),
    n = 0;
  while (n < 999 && E.planMix(F, mx, n + 1, Infinity).cost <= F.gold) n++;
  return n;
}
// The most men of one kind the gold left over after the order u pays for.
export function maxKind(F, u, k) {
  return Math.max(0, Math.floor((F.gold - E.armyCost(F, u)) / E.unitCost(F, k)));
}
// The screen opens on the mix last chosen; By kind starts empty.
export const REC_MODES = ['offensive', 'balanced', 'defensive', 'custom'];
export function lastMix() {
  var m = null;
  try {
    m = localStorage.getItem('edf-recmix');
  } catch (e) {}
  return REC_MODES.indexOf(m) >= 0 ? m : 'offensive';
}
export function setMix(m) {
  var R = S.rec,
    G = S.G;
  R.mode = m;
  try {
    localStorage.setItem('edf-recmix', m);
  } catch (e) {}
  if (m === 'custom') R.u = {};
  else {
    R.n = Math.max(1, maxMen(G, G.player, m));
    fillRecruit();
  }
}
export function openRecruit(i) {
  S.rec = { at: i, mode: 'offensive', n: 1, u: {}, help: false };
  setMix(lastMix());
  $('recWhere').textContent = S.G.provinces[i].name;
  showRecruit();
  var d = $('recruit');
  if (d.showModal) d.showModal();
  else d.setAttribute('open', '');
  SFX.tick();
}
export function showRecruit() {
  $('recBody').innerHTML = S.rec.help ? recruitHelp() : recruitHtml();
  $('recHelp').setAttribute('aria-pressed', S.rec.help);
}
export function recruitHtml() {
  var G = S.G,
    me = G.player,
    F = G.factions[me],
    R = S.rec,
    p = G.provinces[R.at],
    h = '';
  h +=
    '<div class="rtop"><span class="gold num"><span class="coin"></span><b>' +
    Math.floor(F.gold) +
    '</b> gold</span><span class="hint">Here: ' +
    (p.men ? esc(armyText(G, me, p.u)) : 'nobody') +
    '</span></div>';
  h += '<div class="mixes" role="radiogroup" aria-label="Mix of troops">';
  REC_MODES.forEach(function (m) {
    var tip = MIX_BLURB[m] + (m === 'custom' ? '' : ' ' + mixSplit(E.presetMix(G, me, m)) + '.');
    h +=
      '<button role="radio" id="rm-' +
      m +
      '" title="' +
      esc(tip) +
      '" aria-checked="' +
      (R.mode === m) +
      '" data-rmode="' +
      m +
      '" class="' +
      (R.mode === m ? 'on' : '') +
      '">' +
      MIX_NAME[m] +
      '</button>';
  });
  h += '</div>';
  h +=
    '<div class="rmen" id="rnrow"' +
    (R.mode === 'custom' ? ' hidden' : '') +
    '><span>Men</span><div class="stepper"><button data-rstep="-1" data-hold="1" aria-label="One man fewer">−</button><b id="rn">' +
    R.n +
    '</b><button data-rstep="1" data-hold="1" aria-label="One man more">+</button></div><button class="kmax" data-rmax="1" title="As many as your gold pays for">Max</button></div>';
  h += '<ul class="rkinds">';
  E.KINDS.filter(function (k) {
    return E.canRaise(F, k);
  }).forEach(function (k) {
    var U = E.UNITS[k];
    h +=
      '<li id="rr-' +
      k +
      '" class="' +
      (R.u[k] ? 'on' : '') +
      '" title="' +
      esc(U.blurb + ' ' + beats(k)) +
      '"><div class="rk"><b>' +
      U.name +
      '</b>' +
      boostTag(G, me, k) +
      '<small>' +
      E.unitCost(F, k) +
      ' gold' +
      (p.u[k] ? ' · ' + p.u[k] + ' here' : '') +
      '</small></div>' +
      '<div class="stepper"><button data-kstep="-1" data-k="' +
      k +
      '" data-hold="1" aria-label="One ' +
      esc(U.name) +
      ' fewer">−</button><b id="rk-' +
      k +
      '">' +
      (R.u[k] || 0) +
      '</b><button data-kstep="1" data-k="' +
      k +
      '" data-hold="1" aria-label="One ' +
      esc(U.name) +
      ' more">+</button></div>' +
      '<button class="kmax" data-kmax="' +
      k +
      '" title="Spend the rest of your gold on ' +
      esc(U.name.toLowerCase()) +
      '">Max</button></li>';
  });
  h += '</ul>';
  h += '<div id="rafter">' + recruitAfter() + '</div>';
  return h;
}
// The ? view: the presets, the full table of kinds, and how recruits work.
export function recruitHelp() {
  var G = S.G,
    me = G.player,
    F = G.factions[me],
    p = G.provinces[S.rec.at],
    h = '';
  h +=
    '<p style="margin:4px 0 8px">Choose a mix and how many men, or buy each kind yourself with By kind. Max fills the order with as many as your gold pays for. Recruits are quality ' +
    F.tech +
    ': they defend at once and can march from next turn.</p>';
  h += '<ul style="margin:0 0 8px;padding-left:20px">';
  ['offensive', 'balanced', 'defensive'].forEach(function (m) {
    h +=
      '<li><b>' +
      MIX_NAME[m] +
      '.</b> ' +
      esc(MIX_BLURB[m]) +
      ' <span class="hint">' +
      esc(mixSplit(E.presetMix(G, me, m))) +
      '</span></li>';
  });
  h += '</ul>';
  h +=
    '<table class="kinds"><thead><tr><th>Kind</th><th>Attack</th><th>Defence</th><th>Price</th><th>Upkeep</th><th>Here</th></tr></thead><tbody>';
  E.KINDS.filter(function (k) {
    return E.canRaise(F, k);
  }).forEach(function (k) {
    var U = E.UNITS[k];
    h +=
      '<tr><td><b>' +
      U.name +
      '</b>' +
      boostTag(G, me, k) +
      '<small>' +
      esc(U.blurb) +
      ' ' +
      esc(beats(k)) +
      '</small></td><td>' +
      U.att +
      '</td><td>' +
      U.def +
      '</td><td>' +
      E.unitCost(F, k) +
      'g</td><td>' +
      (U.up * E.CFG.upkeep).toFixed(2) +
      '</td><td>' +
      (p.u[k] || '–') +
      '</td></tr>';
  });
  h += '</tbody></table>';
  h += '<p class="hint">Upkeep is gold a turn for each man. The Rules list every matchup.</p>';
  h += '<div class="action"><button class="primary" data-rhelp="0">Back</button></div>';
  return h;
}
export function recruitAfter() {
  var G = S.G,
    me = G.player,
    F = G.factions[me],
    R = S.rec,
    u = R.u,
    p = G.provinces[R.at],
    men = E.total(u),
    cost = E.armyCost(F, u),
    h = '';
  var after = {
    owner: me,
    u: E.addArmy(E.copyArmy(p.u), u),
    level: p.level,
    q: men + p.men ? (p.q * p.men + F.tech * men) / (p.men + men) : 0,
  };
  var net = E.income(G, me) - E.upkeep(G, me);
  h +=
    '<div class="rsum"><span><b>' +
    menText(men) +
    '</b> · ' +
    cost +
    ' gold</span><span class="hint" title="Defence of ' +
    esc(p.name) +
    ', and income a turn after upkeep">Defence ' +
    Math.round(E.defenceOf(p, G)) +
    ' → <b style="color:var(--ink)">' +
    Math.round(E.defenceOf(after, G)) +
    '</b> · income ' +
    signed(net) +
    ' → <b style="color:var(--ink)">' +
    signed(net - E.upkeepOf(u)) +
    '</b></span></div>';
  if (cost > F.gold)
    h += '<p style="margin:6px 0 0;color:var(--war)">That costs ' + cost + ' gold and you have ' + Math.floor(F.gold) + '.</p>';
  h +=
    '<div class="action"><button class="primary" data-act="dorecruit"' +
    (men && cost <= F.gold ? '' : ' disabled') +
    '>Raise ' +
    menText(men) +
    '</button><button data-rclear="1"' +
    (men ? '' : ' disabled') +
    '>Clear</button><button data-act="recclose">Cancel</button></div>';
  return h;
}
// A boosted kind, from a fortune card.
export function boostTag(G, f, k) {
  var b = E.boostOf(G, f),
    c = G.factions[f].cheap,
    h = '';
  if (b && b[k])
    h +=
      '<span class="bst" title="Fights ' +
      Math.round(b[k] * 100) +
      '% harder, from a fortune card">+' +
      Math.round(b[k] * 100) +
      '%</span>';
  if (c && c[k])
    h +=
      '<span class="bst cheap" title="Costs ' +
      Math.round(c[k] * 100) +
      '% less, from an armourers’ guild">' +
      Math.round(c[k] * 100) +
      '% off</span>';
  return h;
}
// What a kind is good and bad against, from the matchup table.
export function beats(k) {
  var good = [],
    bad = [];
  E.KINDS.forEach(function (j) {
    var v = E.VS[k][j];
    if (v >= 1.4) good.push(E.UNITS[j].name.toLowerCase());
    else if (v <= 0.7) bad.push(E.UNITS[j].name.toLowerCase());
  });
  return (good.length ? 'Beats ' + nameJoin(good) : 'No easy prey') + (bad.length ? '; weak against ' + nameJoin(bad) : '') + '.';
}
export function nameJoin(a) {
  return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
}
// An army in words, the leader by name: "Saladin with 12 spearmen, 4 knights".
export function armyText(G, f, u) {
  var v = E.copyArmy(u || {});
  delete v.lead;
  var s = E.describe(v),
    F = G.factions[f];
  return u && u.lead && F ? F.leader + (s ? ' with ' + s : '') : s;
}
export function leaderOf(G, f) {
  var F = G.factions[f];
  return F && F.leader ? F.leader : 'Your leader';
}
export function signed(x) {
  return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1);
}
// Refreshes the numbers without rebuilding the buttons, so a held button keeps counting.
export function refreshRecruit() {
  var R = S.rec;
  if (R.help) return;
  E.KINDS.forEach(function (k) {
    var el = $('rk-' + k);
    if (el) el.textContent = R.u[k] || 0;
    var li = $('rr-' + k);
    if (li) li.className = R.u[k] ? 'on' : '';
  });
  REC_MODES.forEach(function (m) {
    var b = $('rm-' + m);
    b.className = R.mode === m ? 'on' : '';
    b.setAttribute('aria-checked', R.mode === m);
  });
  $('rnrow').hidden = R.mode === 'custom';
  $('rn').textContent = R.n;
  $('rafter').innerHTML = recruitAfter();
}
// One step of a − or + button: the men of a mix, or one kind (which turns the order into By kind, keeping its numbers).
export function recruitStep(b) {
  var R = S.rec,
    d = +(b.getAttribute('data-rstep') || b.getAttribute('data-kstep')),
    k = b.getAttribute('data-k');
  if (!k) {
    R.n = Math.max(1, R.n + d);
    fillRecruit();
    return;
  }
  if (R.mode !== 'custom') {
    R.mode = 'custom';
    R.u = E.copyArmy(R.u);
  }
  var n = Math.max(0, (R.u[k] || 0) + d);
  if (n) R.u[k] = n;
  else delete R.u[k];
}
export function onRecruitClick(e) {
  var b = e.target.closest('button');
  if (!b || b.disabled) return;
  var R = S.rec,
    G = S.G,
    me = G.player,
    F = G.factions[me];
  if (HOLD.skip) {
    HOLD.skip = false;
    if (b.getAttribute('data-hold')) return;
  }
  if (b.getAttribute('data-rhelp')) {
    R.help = b.getAttribute('data-rhelp') === '1' && !R.help;
    showRecruit();
    SFX.tick();
    return;
  }
  if (b.getAttribute('data-rmode')) {
    setMix(b.getAttribute('data-rmode'));
    SFX.tick();
  } else if (b.getAttribute('data-hold')) recruitStep(b);
  else if (b.getAttribute('data-rmax')) {
    R.n = Math.max(1, maxMen(G, me, R.mode));
    fillRecruit();
  } else if (b.getAttribute('data-kmax')) {
    var k = b.getAttribute('data-kmax');
    if (R.mode !== 'custom') setMix('custom');
    var n = (R.u[k] || 0) + maxKind(F, R.u, k);
    if (n) R.u[k] = n;
    SFX.tick();
  } else if (b.getAttribute('data-rclear')) setMix('custom');
  else if (b.getAttribute('data-act') === 'recclose') {
    $('recruit').close();
    return;
  } else if (b.getAttribute('data-act') === 'dorecruit') {
    var got = {},
      p = G.provinces[R.at];
    E.KINDS.forEach(function (k) {
      if (R.u[k]) {
        var n = E.recruit(G, me, R.at, k, R.u[k]);
        if (n) got[k] = n;
      }
    });
    $('recruit').close();
    S.msg = E.total(got)
      ? E.describe(got) + ' raised in ' + p.name + '. They defend at once and can march from next turn.'
      : 'Not enough gold.';
    if (E.total(got)) SFX.coin();
    renderAll();
    return;
  } else return;
  refreshRecruit();
}
// Holding − or + keeps counting: after a short pause, about twelve steps a second.
export const HOLD = { t: null, skip: false };
export function holdStop() {
  if (HOLD.t) {
    clearTimeout(HOLD.t);
    clearInterval(HOLD.t);
    HOLD.t = null;
  }
}
export function holdStart(e, step, refresh) {
  var b = e.target.closest('button[data-hold]');
  if (!b || b.disabled || e.button > 0) return;
  holdStop();
  HOLD.skip = false;
  HOLD.t = setTimeout(function () {
    HOLD.skip = true;
    step(b);
    refresh();
    HOLD.t = setInterval(function () {
      step(b);
      refresh();
    }, 80);
  }, 400);
}
export function onRecruitDown(e) {
  holdStart(e, recruitStep, refreshRecruit);
}
export function onMoveDown(e) {
  if (S.moveFrom != null && S.moveTo != null) holdStart(e, moveStep, refreshMove);
}
