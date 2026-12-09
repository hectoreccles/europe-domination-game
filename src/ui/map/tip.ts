// The hover tip over the map: a province's facts. It is built once; moving to another province only
// changes its text, and moving within one only moves it, so it keeps up with the mouse.
import type { GameState, ProvIndex } from '../../engine/types.ts';
import { $, E, R, S } from '../core.ts';
import { relOf } from '../panes/Standings.tsx';
import { armyText, leaderOf } from '../recruit.ts';
import { famineText, plagueText } from './ProvInfo.tsx';

/** How far past the pointer the tip sits, and the room it needs: nearer an edge than this, it flips to the other side. */
const GAP = 14,
  ROOM_X = 270,
  ROOM_Y = 250;

const el = (tag: string, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** The tip's parts, made once (build). */
let T: {
  name: HTMLElement;
  owner: Text;
  rel: HTMLElement;
  vals: HTMLElement[];
  plague: HTMLElement;
  famine: HTMLElement;
  kinds: HTMLElement;
  lead: HTMLElement;
  leadPre: Text;
  leadName: HTMLElement;
  leadPost: Text;
} | null = null;

function build(tip: HTMLElement) {
  const name = el('h3'),
    ownerLine = el('div', 'hint tip-owner'),
    owner = document.createTextNode(''),
    rel = el('span', 'chip');
  ownerLine.append(owner, rel);
  const rows: HTMLElement[] = [];
  const vals = ['Army', 'Defence', 'Development', 'Wealth', 'Income'].map((k) => {
    const row = el('div', 'row'),
      v = el('span', 'num');
    row.append(el('span', undefined, k), v);
    rows.push(row);
    return v;
  });
  const plague = el('p', 'hint evhint'),
    famine = el('p', 'hint evhint'),
    kinds = el('p', 'kindline'),
    lead = el('p', 'leadline'),
    leadPre = document.createTextNode(''),
    leadName = el('b'),
    leadPost = document.createTextNode('');
  const crown = el('span', 'crown', '♛ ');
  crown.setAttribute('aria-hidden', 'true');
  lead.append(crown, leadPre, leadName, leadPost);
  tip.replaceChildren(name, ownerLine, ...rows, plague, famine, kinds, lead);
  T = { name, owner, rel, vals, plague, famine, kinds, lead, leadPre, leadName, leadPost };
}

/** Sets a line's text, or hides it when there is none. Text is written only when it changed. */
function line(e: HTMLElement, text: string | null) {
  e.hidden = !text;
  if (text && e.textContent !== text) e.textContent = text;
}
function set(e: HTMLElement | Text, text: string) {
  if (e.textContent !== text) e.textContent = text;
}

function fill(G: GameState, i: ProvIndex) {
  const t = T!,
    p = G.provinces[i]!,
    me = G.player;
  set(t.name, p.name);
  set(t.owner, E.fname(G, p.owner));
  const rel = p.owner !== R ? relOf(G, me, p.owner) : null;
  line(t.rel, rel && rel[0].toUpperCase() + rel.slice(1));
  if (rel) t.rel.className = `chip ${rel}`;
  const v = [
    p.men + (p.men ? ` · quality ${p.q.toFixed(1)}` : ''),
    String(Math.round(E.defenceOf(p, G))),
    `${p.level} of ${E.CFG.levelMax}`,
    String(p.wealth),
    `${E.provIncome(p).toFixed(1)} gold`,
  ];
  v.forEach((s, k) => {
    set(t.vals[k]!, s);
  });
  line(t.plague, plagueText(G, me, p));
  line(t.famine, famineText(p));
  line(t.kinds, p.men ? armyText(G, p.owner, p.u) : null);
  t.lead.hidden = !p.u.lead;
  if (p.u.lead) {
    const mine = p.owner === me;
    set(t.leadPre, mine ? 'Your leader, ' : '');
    set(t.leadName, leaderOf(G, p.owner));
    set(t.leadPost, mine ? ', is here.' : ' is here');
  }
}

/** The province the tip shows. */
let at: ProvIndex | null = null;

export function hideTip() {
  $('tip').hidden = true;
  at = null;
}
/** The game changed under the tip: it is filled afresh at the next movement. */
export function staleTip() {
  at = null;
}

export function moveTip(e: PointerEvent, i: ProvIndex) {
  const tip = $('tip');
  // Read the map's place before anything is written, so the browser need not lay the page out again to answer.
  const box = $('mapcard').getBoundingClientRect(),
    x = e.clientX - box.left,
    y = e.clientY - box.top;
  if (!T) build(tip);
  if (i !== at || tip.hidden) {
    fill(S.G, i);
    tip.hidden = false;
    at = i;
  }
  // Near the right or bottom edge the tip flips to the pointer's other side; the percentages are of the tip's
  // own size, so it is never measured.
  const left = x + ROOM_X > box.width,
    up = y + ROOM_Y > box.height;
  tip.style.transform =
    `translate(${Math.round(left ? x - GAP : x + GAP)}px,${Math.round(up ? y - GAP : y + GAP)}px)` +
    (left || up ? ` translate(${left ? '-100%' : '0'},${up ? '-100%' : '0'})` : '');
}
