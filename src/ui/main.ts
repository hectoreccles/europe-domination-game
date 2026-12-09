// Starts the page: fills the menus, builds the map, wires every control, and picks up a live game or starts one.
import '@fontsource/im-fell-english-sc';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/400-italic.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '../styles/game.css';
import '../styles/shell.css';
import '../styles/panes.css';

import { onPane, onPaneInput } from './actions.ts';
import { onChartLeave, onChartMove, renderChart } from './chart.ts';
import { $, E, S } from './core.ts';
import { renderAll, renderPane, TABS } from './frame.ts';
import { buildMap } from './map/map.ts';
import { renderOrders } from './map/orders.ts';
import { initMenu } from './menu.ts';
import { openPast, PAST_KEY, showPast } from './past.ts';
import { exportRecorded, recording, setRecording, startOfTurn } from './recorder.ts';
import { holdStop, onMoveDown, onRecruitClick, onRecruitDown } from './recruit.ts';
import { finishReplay } from './replay.ts';
import { openRules } from './rules.ts';
import { saveOnLeave } from './saves.ts';
import { SFX } from './sound.ts';
import { applySavedTheme, initTheme } from './theme.ts';
import { initTips } from './tips.ts';
import { endTurn, foldMenuOnPhone, openBoard, setMenu, showStart, start, stop, surrender, tick } from './turn.ts';

/** The element an event happened on. */
const at = (e: Event) => e.target as Element;
const dialog = (id: string) => $<HTMLDialogElement>(id);
const bar = () => document.querySelector('.bar')!;

export function init() {
  applySavedTheme();
  initTips();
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
  initMenu();
  $<HTMLInputElement>('recordChk').checked = recording();
  $('recordChk').onchange = function () {
    setRecording($<HTMLInputElement>('recordChk').checked);
    if (recording()) startOfTurn(S.G);
  };
  $('exportRecBtn').onclick = function () {
    // The result is said in the menu, under the button.
    const note = (t: string) => ($('exportNote').textContent = t);
    exportRecorded().then(
      (n) => note(n ? `Exported ${n} recorded game${n > 1 ? 's' : ''}.` : 'No games recorded yet: turn on Record my games and play.'),
      () => note('The recordings could not be exported.'),
    );
  };
  // A new game goes back to the start screen to choose a court; a game of yours in play is saved for Continue.
  $('newBtn').onclick = function () {
    setMenu(false);
    showStart();
  };
  $('bannerBtn').onclick = showStart;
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
    if (e.key === 'Escape' && bar().classList.contains('menu-open')) {
      setMenu(false);
      $('menuBtn').focus();
    }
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
  // Surrender asks first, in a dialog of its own over whatever the map shows (a card offer, a battle…).
  const surDlg = dialog('surrenderDlg');
  $('surrender2').onclick = function () {
    const G = S.G,
      me = G.player;
    if (!me) return;
    setMenu(false);
    finishReplay();
    $('surText').textContent =
      `${G.factions[me]!.name} lay down their arms in turn ${G.turn}, holding ${E.size(G, me)} provinces. ` +
      'The game ends here and goes into Past games as a surrender.';
    SFX.tick();
    surDlg.showModal();
  };
  $('surKeep').onclick = function () {
    surDlg.close();
  };
  $('surYes').onclick = function () {
    surDlg.close();
    surrender();
  };
  surDlg.addEventListener('click', function (e) {
    if (e.target === surDlg) surDlg.close();
  });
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
      SFX.page();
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
  openBoard();
}

init();
