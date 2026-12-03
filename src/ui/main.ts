// @ts-nocheck: typed as each part moves to Preact
// Starts the page: fills the menus, builds the map, wires every control, and picks up a live game or starts one.
import '@fontsource/im-fell-english-sc';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/400-italic.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '../styles/game.css';
import { onPane, onPaneInput } from './actions.ts';
import { onChartMove, renderChart } from './chart.ts';
import { $, D, S } from './core.ts';
import { esc } from './format.ts';
import { renderAll, renderPane, TABS } from './frame.ts';
import { buildMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { fullW, glideTo, homeView, PZ, setView, zoomCentre } from './map/zoom.ts';
import { openPast, PAST_KEY, pastHtml } from './past.ts';
import { holdStop, onMoveDown, onRecruitClick, onRecruitDown } from './recruit.ts';
import { finishReplay } from './replay.ts';
import { byDifficulty, openRules, RATE_NAME } from './rules.ts';
import { DIFF_NAME, OLD_ID, resumeAuto, saveOnLeave } from './saves.ts';
import { SFX } from './sound.ts';
import { initTips } from './tips.ts';
import { endTurn, foldMenuOnPhone, newGame, setMenu, start, stop, tick } from './turn.ts';

export function init() {
  initTips();
  var sel = $('who');
  sel.innerHTML =
    '<option value="">Nobody – watch the computer</option>' +
    byDifficulty(D.factions)
      .map(function (f) {
        var r = (D.ratings || {})[f[0]];
        return '<option value="' + f[0] + '">' + esc(f[1]) + (r ? ' · ' + RATE_NAME[r[0]] : '') + '</option>';
      })
      .join('');
  try {
    var d0 = localStorage.getItem('edf-level') || OLD_ID[localStorage.getItem('edf-diff')],
      s0 = localStorage.getItem('edf-style');
    if (d0 === 'cunning') {
      d0 = 'hard';
      s0 = s0 || 'cunning';
    } // Cunning was a level of its own in versions 46 to 48
    if (DIFF_NAME[d0]) $('diff').value = d0;
    if (s0 === 'feudal' || s0 === 'cunning' || s0 === 'vigilant' || s0 === 'varied') $('style').value = s0;
  } catch (e) {}
  buildMap();
  $('playBtn').onclick = function () {
    S.running ? stop() : start();
  };
  $('stepBtn').onclick = function () {
    stop();
    tick();
  };
  $('speed').onchange = function () {
    if (S.running) start();
  };
  try {
    var r0 = localStorage.getItem('edf-replay');
    if (r0 === '500') r0 = '1000';
    if (r0 === '1000' || r0 === '200' || r0 === '0') $('replaySel').value = r0;
  } catch (e) {}
  $('replaySel').onchange = function () {
    try {
      localStorage.setItem('edf-replay', $('replaySel').value);
    } catch (e) {}
  };
  $('newBtn').onclick = newGame;
  $('bannerBtn').onclick = function () {
    $('banner').hidden = true;
    newGame();
  };
  $('endTurnBtn').onclick = endTurn;
  $('rulesBtn').onclick = function () {
    foldMenuOnPhone();
    openRules();
  };
  $('menuBtn').onclick = function () {
    setMenu(!document.querySelector('.bar').classList.contains('menu-open'));
  };
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.bar') && document.querySelector('.bar').classList.contains('menu-open') && !e.target.closest('dialog'))
      setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.querySelector('.bar').classList.contains('menu-open')) setMenu(false);
  });
  $('pastBtn').onclick = function () {
    foldMenuOnPhone();
    openPast();
  };
  $('pastClose').onclick = function () {
    $('past').close();
  };
  $('past').addEventListener('click', function (e) {
    if (e.target === $('past')) $('past').close();
    if (e.target.getAttribute && e.target.getAttribute('data-act') === 'clearpast' && confirm('Delete the record of every past game?')) {
      try {
        localStorage.removeItem(PAST_KEY);
      } catch (x) {}
      $('pastBody').innerHTML = pastHtml();
    }
  });
  $('surrender2').onclick = function () {
    $('menuBtn').click();
    $('surrenderBtn').onclick();
  };
  $('surrenderBtn').onclick = function () {
    finishReplay();
    S.dialog = 'surrender';
    S.sel = null;
    SFX.tick();
    renderOrders();
  };
  $('rulesClose').onclick = function () {
    $('rules').close();
  };
  $('cardwinClose').onclick = function () {
    $('cardwin').close();
  };
  $('rules').addEventListener('click', function (e) {
    if (e.target === $('rules')) $('rules').close();
  });
  $('saveBtn').onclick = function () {
    finishReplay();
    foldMenuOnPhone();
    S.dialog = S.dialog === 'saves' ? null : 'saves';
    S.msg = '';
    SFX.tick();
    renderOrders();
  };
  $('soundBtn').onclick = function () {
    SFX.toggle();
    renderAll();
  };
  TABS.forEach(function (t) {
    $('tab-' + t).onclick = function () {
      finishReplay();
      S.tab = t;
      S.msg = '';
      SFX.tick();
      renderPane();
    };
  });
  $('pane').addEventListener('click', onPane);
  $('pane').addEventListener('change', onPaneInput);
  $('orders').addEventListener('click', onPane);
  $('orders').addEventListener('change', onPaneInput);
  $('orders').addEventListener('pointerdown', onMoveDown);
  $('orders').addEventListener('pointerout', function (e) {
    if (e.target.closest && e.target.closest('button[data-hold]')) holdStop();
  });
  $('recClose').onclick = function () {
    $('recruit').close();
  };
  $('recruit').addEventListener('click', function (e) {
    if (e.target === $('recruit')) $('recruit').close();
    else onRecruitClick(e);
  });
  $('recruit').addEventListener('pointerdown', onRecruitDown);
  ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) {
    window.addEventListener(ev, holdStop);
  });
  $('recruit').addEventListener('pointerleave', holdStop);
  $('recruit').addEventListener('pointerout', function (e) {
    if (e.target.closest && e.target.closest('button[data-hold]')) holdStop();
  });
  $('recruit').addEventListener('close', holdStop);
  // Keys for the map: + and − zoom, 0 shows the whole map, H your realm, the arrows pan.
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !S.G) return;
    var t = e.target,
      tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || document.querySelector('dialog[open]')) return;
    var v = PZ.v,
      step = v.w * 0.15,
      k = e.key;
    if (k === '+' || k === '=') zoomCentre(1.5);
    else if (k === '-' || k === '_') zoomCentre(1 / 1.5);
    else if (k === '0') glideTo(0, 0, fullW());
    else if (k === 'h' || k === 'H') homeView();
    else if (k === 'ArrowLeft') glideTo(v.x - step, v.y, v.w);
    else if (k === 'ArrowRight') glideTo(v.x + step, v.y, v.w);
    else if (k === 'ArrowUp') glideTo(v.x, v.y - step, v.w);
    else if (k === 'ArrowDown') glideTo(v.x, v.y + step, v.w);
    else return;
    e.preventDefault();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (S.replay) {
      finishReplay();
      return;
    }
    if (S.G.pending) return;
    if (S.moveFrom != null) {
      S.moveFrom = S.moveTo = null;
      SFX.cancel();
    } else {
      S.sel = null;
      S.report = null;
      S.dialog = null;
    }
    renderAll();
  });
  $('pane').addEventListener('mouseover', function (e) {
    var r = e.target.closest('tr[data-f]');
    var f = r ? r.getAttribute('data-f') : null;
    if (f !== S.hoverF) {
      S.hoverF = f;
      renderChart();
    }
  });
  $('pane').addEventListener('mouseleave', function () {
    if (S.hoverF) {
      S.hoverF = null;
      renderChart();
    }
  });
  $('chart').addEventListener('pointermove', onChartMove);
  $('chart').addEventListener('pointerdown', onChartMove);
  $('chart').addEventListener('mouseleave', function () {
    $('ctip').hidden = true;
    var c = $('cross');
    if (c) c.setAttribute('visibility', 'hidden');
  });
  // A window that changes shape keeps the whole map in view if that is what was showing.
  window.addEventListener('resize', function () {
    if (S.G) {
      renderChart();
      if (PZ.full) setView(0, 0, fullW());
      else setView(PZ.v.x, PZ.v.y, PZ.v.w);
    }
  });
  // Orders given this turn are kept when the window is hidden or closed.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') saveOnLeave();
  });
  window.addEventListener('pagehide', saveOnLeave);
  if (!resumeAuto()) newGame();
}

init();
