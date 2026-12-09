// The start screen's panel beside the board: continue a game, load one, or choose a court to play. The court picked
// (or under the mouse) is lit on the map (MapView's startLit).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FactionId, FactionRow, GameState } from '../../engine/types.ts';
import { D, E, S } from '../core.ts';
import { ago, shade, year } from '../format.ts';
import { renderAll } from '../frame.ts';
import { hoverCourt } from '../map/map.ts';
import { openPast, pastGames } from '../past.ts';
import { byDifficulty, openRules, RATE_NAME } from '../rules.ts';
import { autoLabel, deleteSave, loadSave, saveIndex } from '../saves.ts';
import { SFX } from '../sound.ts';
import { newGame } from '../turn.ts';

/** A court's head start or handicap, and its troops, in a few words each. */
function traits(f: FactionRow) {
  const p = f[3],
    out: string[] = [];
  if (p.startMen && p.startMen !== 1) {
    const k = Math.round(Math.abs(p.startMen - 1) * 100);
    out.push(p.startMen > 1 ? `${k}% more men at the start` : `${k}% fewer men at the start`);
  }
  if (p.startTech) out.push('Quality 1 troops from the start');
  if (p.horseArchers) out.push('Raises horse archers');
  return out;
}

/** What a court starts with on the board: provinces, men and income. */
function holdings(G: GameState, f: FactionId) {
  let men = 0;
  for (const p of G.provinces) if (p.owner === f) men += p.men;
  return { provs: E.size(G, f), men, income: Math.round(E.income(G, f)) };
}

/** Your own games as a court: how many, and how many won. */
function record(f: FactionId) {
  const games = pastGames().filter((r) => r.faction === f);
  return { played: games.length, won: games.filter((r) => r.result === 'win').length };
}

function Court({ f, G, picked, onPick }: { f: FactionRow; G: GameState; picked: boolean; onPick: (f: FactionId) => void }) {
  const id = f[0],
    r = (D.ratings || {})[id],
    h = holdings(G, id),
    F = G.factions[id]!;
  const ref = useRef<HTMLDivElement>(null);
  // A court picked on the map scrolls into view in the list. Only the list scrolls, never the page: on a phone the
  // list is part of the page, and the board above it stays where it is.
  useEffect(() => {
    const el = ref.current,
      list = el?.parentElement;
    if (!picked || !el || !list || list.scrollHeight <= list.clientHeight) return;
    const top = el.offsetTop, // the list is positioned, so this is from its top
      bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 6;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 6;
  }, [picked]);
  const rec = picked ? record(id) : null,
    tr = picked ? traits(f) : [];
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the radiogroup around the courts handles the keys (StartPanel onKey)
    <div
      ref={ref}
      class="court"
      role="radio"
      aria-checked={picked}
      tabIndex={picked ? 0 : -1}
      data-f={id}
      onClick={() => onPick(id)}
      onMouseEnter={() => hoverCourt(id)}
    >
      <span class="court-sw" style={{ background: shade(f[2]) }} />
      <div class="court-main">
        <div class="court-head">
          <b class="court-name">{f[1]}</b>
          {r ? <span class={`rate ${r[0]}`}>{RATE_NAME[r[0]]}</span> : null}
        </div>
        <div class="court-stats num">
          {h.provs} provinces · {h.men} men · +{h.income} gold
        </div>
        {picked ? (
          <div class="court-more">
            {r ? <p>{r[1]}</p> : null}
            <ul>
              {F.leader ? <li>Led by {F.leader}</li> : null}
              {tr.map((t) => (
                <li>{t}</li>
              ))}
            </ul>
            {rec && rec.played ? (
              <p class="court-rec">
                Your record: {rec.won} won of {rec.played} game{rec.played > 1 ? 's' : ''}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The saved games in this browser, to load one or delete it. */
function Saves({ back }: { back: () => void }) {
  const [, redraw] = useState(0);
  const list = saveIndex();
  return (
    <div class="start-saves">
      <div class="start-subhead">
        <h2>Saved games</h2>
        <button type="button" class="linkish" onClick={back}>
          ← Back
        </button>
      </div>
      {list === null ? (
        <p class="hint">This browser window doesn’t allow saving, for example in private browsing.</p>
      ) : list.length ? (
        <ul class="saves">
          {list.map((x) => (
            <li>
              <span>
                {x.label}
                {x.id === 'auto' ? <span class="hint"> (autosave)</span> : null}
                <br />
                <span class="hint">{new Date(x.at).toLocaleString()}</span>
              </span>
              <button
                type="button"
                class="primary"
                onClick={() => {
                  if (loadSave(x.id)) SFX.turn();
                  else alert('That save couldn’t be loaded.');
                }}
              >
                Load
              </button>
              <button
                type="button"
                aria-label={`Delete ${x.label}`}
                onClick={() => {
                  if (!confirm(`Delete the save “${x.label}”?`)) return;
                  deleteSave(x.id);
                  redraw((n) => n + 1);
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="hint">No saves yet. Your game is saved automatically each time you end a turn.</p>
      )}
    </div>
  );
}

export function StartPanel() {
  const G = S.G;
  const [view, setView] = useState<'pick' | 'saves'>('pick');
  const [events, setEvents] = useState(true);
  const [leaders, setLeaders] = useState(true);
  // Read each time the start screen opens, and again on coming back from the saves (the autosave may be deleted there).
  const cont = useMemo(autoLabel, [G, view]);
  const courts = useMemo(() => byDifficulty(D.factions), []);
  const pick = S.startFocus ?? courts[0]![0];
  const pickRow = courts.find((f) => f[0] === pick)!;
  const listRef = useRef<HTMLDivElement>(null);
  const keyed = useRef(false);

  const choose = (f: FactionId) => {
    if (f === S.startFocus) return;
    S.startFocus = f;
    S.startHover = null;
    SFX.tick();
    renderAll();
  };
  const begin = () => {
    SFX.turn();
    newGame(pick, { events, leaders });
  };
  const watch = () => newGame(null, { events, leaders });
  const resume = () => {
    if (loadSave('auto')) SFX.turn();
  };

  // Arrow keys walk the list (and keep the keyboard on the picked court); Enter begins.
  const onKey = (e: KeyboardEvent) => {
    const i = courts.findIndex((f) => f[0] === pick);
    let j = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % courts.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + courts.length) % courts.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = courts.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      begin();
      return;
    }
    if (j < 0) return;
    e.preventDefault();
    keyed.current = true;
    choose(courts[j]![0]);
  };
  useEffect(() => {
    if (!keyed.current) return;
    keyed.current = false;
    listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [pick]);

  // Esc leaves the saves; C continues the game in progress.
  useEffect(() => {
    const onDoc = (e: KeyboardEvent) => {
      if (S.screen !== 'start' || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      const t = e.target as Element;
      if (t.closest && t.closest('input, select, textarea')) return;
      if (e.key === 'Escape' && view === 'saves') setView('pick');
      else if ((e.key === 'c' || e.key === 'C') && cont) resume();
    };
    document.addEventListener('keydown', onDoc);
    return () => document.removeEventListener('keydown', onDoc);
  });

  if (view === 'saves')
    return (
      <div class="start-inner">
        <Saves back={() => setView('pick')} />
      </div>
    );

  return (
    <div class="start-inner">
      <header class="start-brand">
        <h1>Fortunes of War</h1>
        <p>Europe, AD {year(G.turn)}. Eleven courts, one continent. Take your court from its first provinces to mastery of Europe.</p>
      </header>

      {cont ? (
        <div class="start-continue">
          <div>
            <div class="eyebrow">Game in progress</div>
            <b>{cont.label}</b>
            {cont.at ? (
              <div class="start-continue-when" title={new Date(cont.at).toLocaleString()}>
                Last played {ago(cont.at)}
              </div>
            ) : null}
          </div>
          <button type="button" class="primary" onClick={resume} aria-keyshortcuts="C">
            Continue
          </button>
        </div>
      ) : null}

      <nav class="start-links">
        <button type="button" class="linkish" onClick={() => setView('saves')}>
          Load a saved game
        </button>
        <button type="button" class="linkish" onClick={() => openRules()}>
          How to play
        </button>
        <button type="button" class="linkish" onClick={() => openPast()}>
          Past games
        </button>
      </nav>

      <h2 class="start-subhead" id="courtsTitle">
        Choose your court
      </h2>
      <div
        class="court-list"
        role="radiogroup"
        aria-labelledby="courtsTitle"
        ref={listRef}
        onKeyDown={onKey}
        onMouseLeave={() => hoverCourt(null)}
      >
        {courts.map((f) => (
          <Court f={f} G={G} picked={f[0] === pick} onPick={choose} />
        ))}
      </div>

      <footer class="start-foot">
        <details class="start-opts">
          <summary>Options</summary>
          <label>
            <input type="checkbox" class="tick" checked={events} onChange={(e) => setEvents((e.target as HTMLInputElement).checked)} /> Random events
            (plague, famine, raiders, schism)
          </label>
          <label>
            <input type="checkbox" class="tick" checked={leaders} onChange={(e) => setLeaders((e.target as HTMLInputElement).checked)} /> Named rulers
            who can be captured in battle
          </label>
        </details>
        <div class="start-go">
          <button type="button" onClick={watch} title="Start a game with no court of yours and watch the computer play">
            Watch
          </button>
          <button type="button" class="primary start-begin" onClick={begin}>
            Begin as {pickRow[1].replace(/^The /, 'the ')} ▸
          </button>
        </div>
      </footer>
    </div>
  );
}
