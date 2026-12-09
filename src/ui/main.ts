// Starts the page: fills the menus, builds the map, wires every control, and picks up a live game or starts one.
import '@fontsource/im-fell-english-sc';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/400-italic.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '../styles/game.css';
import '../styles/shell.css';
import '../styles/panes.css';

import { h, render } from 'preact';
import { onPane, onPaneInput } from './actions.ts';
import { onChartLeave, onChartMove, renderChart } from './chart.ts';
import { FactionOptions } from './components/FactionOptions.tsx';
import { $, S } from './core.ts';
import { renderAll, renderPane, TABS } from './frame.ts';
import { buildMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { openPast, PAST_KEY, showPast } from './past.ts';
import { exportRecorded, recording, setRecording, startOfTurn } from './recorder.ts';
import { holdStop, onMoveDown, onRecruitClick, onRecruitDown } from './recruit.ts';
import { finishReplay } from './replay.ts';
import { openRules } from './rules.ts';
import { resumeAuto, saveOnLeave } from './saves.ts';
import { SFX } from './sound.ts';
import { applySavedTheme, initTheme } from './theme.ts';
import { initTips } from './tips.ts';
import { endTurn, foldMenuOnPhone, newGame, openBoard, setMenu, start, stop, tick } from './turn.ts';

/** The element an event happened on. */
const at = (e: Event) => e.target as Element;
const dialog = (id: string) => $<HTMLDialogElement>(id);
const bar = () => document.querySelector('.bar')!;

export function init() {
  applySavedTheme();
  initTips();
  var sel = $('who');
  render(h(FactionOptions, {}), sel);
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
    if (r0 === '1000' || r0 === '200' || r0 === '0') $<HTMLSelectElement>('replaySel').value = r0;
  } catch (_e) {}
  $('replaySel').onchange = function () {
    try {
      localStorage.setItem('edf-replay', $<HTMLSelectElement>('replaySel').value);
    } catch (_e) {}
  };
  $<HTMLInputElement>('recordChk').checked = recording();
  $('recordChk').onchange = function () {
    setRecording($<HTMLInputElement>('recordChk').checked);
    if (recording()) startOfTurn(S.G);
  };
  $('exportRecBtn').onclick = function () {
    exportRecorded().then(
      (n) => {
        S.msg = n ? `Exported ${n} recorded game${n > 1 ? 's' : ''}.` : 'No games recorded yet: tick Record my games and play.';
        renderAll();
      },
      () => {
        S.msg = 'The recordings could not be exported.';
        renderAll();
      },
    );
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
    setMenu(!bar().classList.contains('menu-open'));
  };
  document.addEventListener('click', function (e) {
    if (!at(e).closest('.bar') && bar().classList.contains('menu-open') && !at(e).closest('dialog')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar().classList.contains('menu-open')) setMenu(false);
  });
  $('pastBtn').onclick = function () {
    foldMenuOnPhone();
    openPast();
  };
  $('pastClose').onclick = function () {
    dialog('past').close();
  };
  $('past').addEventListener('click', function (e) {
    if (e.target === $('past')) dialog('past').close();
    if (at(e).getAttribute && at(e).getAttribute('data-act') === 'clearpast' && confirm('Delete the record of every past game?')) {
      try {
        localStorage.removeItem(PAST_KEY);
      } catch (_x) {}
      showPast();
    }
  });
  // Surrender asks first, in the map card; the second button sits outside the menu.
  const askSurrender = function () {
    finishReplay();
    S.dialog = 'surrender';
    S.sel = null;
    SFX.tick();
    renderOrders();
  };
  $('surrender2').onclick = function () {
    $('menuBtn').click();
    askSurrender();
  };
  $('surrenderBtn').onclick = askSurrender;
  $('rulesClose').onclick = function () {
    dialog('rules').close();
  };
  $('cardwinClose').onclick = function () {
    dialog('cardwin').close();
  };
  $('rules').addEventListener('click', function (e) {
    if (e.target === $('rules')) dialog('rules').close();
  });
  $('saveBtn').onclick = function () {
    finishReplay();
    foldMenuOnPhone();
    S.dialog = S.dialog === 'saves' ? null : 'saves';
    S.msg = '';
    SFX.tick();
    renderOrders();
  };
  initTheme(function () {
    if (S.G) renderAll();
  });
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
    if (at(e).closest && at(e).closest('button[data-hold]')) holdStop();
  });
  $('recClose').onclick = function () {
    dialog('recruit').close();
  };
  $('recruit').addEventListener('click', function (e) {
    if (e.target === $('recruit')) dialog('recruit').close();
    else onRecruitClick(e);
  });
  $('recruit').addEventListener('pointerdown', onRecruitDown);
  ['pointerup', 'pointercancel', 'blur'].forEach(function (ev) {
    window.addEventListener(ev, holdStop);
  });
  $('recruit').addEventListener('pointerleave', holdStop);
  $('recruit').addEventListener('pointerout', function (e) {
    if (at(e).closest && at(e).closest('button[data-hold]')) holdStop();
  });
  $('recruit').addEventListener('close', holdStop);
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
    var r = at(e).closest('tr[data-f]');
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
  // The chart lives in the Standings tab, so its pointer is followed on the pane.
  const onChartPointer = function (e: PointerEvent) {
    if (at(e).closest && at(e).closest('#chart')) onChartMove(e);
    else if ($('ctip') && !$('ctip').hidden) onChartLeave();
  };
  $('pane').addEventListener('pointermove', onChartPointer);
  $('pane').addEventListener('pointerdown', onChartPointer);
  $('pane').addEventListener('pointerleave', function () {
    if ($('ctip')) onChartLeave();
  });
  // The chart is drawn to its width, so a window that changes shape redraws it.
  window.addEventListener('resize', function () {
    if (S.G && $('chart')) renderChart();
  });
  // Faction colours are shaded for the theme (format.ts shade), so a change of system theme redraws them.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
    if (S.G) renderAll();
  });
  // Orders given this turn are kept when the window is hidden or closed.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') saveOnLeave();
  });
  window.addEventListener('pagehide', saveOnLeave);
  if (!resumeAuto()) openBoard();
}

init();
