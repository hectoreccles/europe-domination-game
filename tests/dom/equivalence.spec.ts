// DOM equivalence: plays the legacy page (legacy/index.html) and the app side by side and requires
// the same page after every action.
//
// A seeded "monkey" picks one of the things a player could click on the legacy page (a button, a
// province on the map, a tab, a radio, a retreat target), and does the same on the app. Both pages
// run on Playwright's fake clock with the same seeded Math.random, so the games are identical.
// After each action the clock moves on and every region of the page is compared as normalised HTML:
// attributes sorted, class lists sorted, inline styles as the browser parses them, and runs of
// whitespace collapsed. A mismatch names the region and shows both versions around the first difference.
//
//   npm run test:dom
//   STEPS=600 SESSIONS=6 npm run test:dom    a longer run
import { type Browser, expect, type Page, test } from '@playwright/test';

const LEGACY = 'http://localhost:4174/';
const APP = 'http://localhost:4173/';
const STEPS = Number(process.env.STEPS || 150);
const SESSIONS = Number(process.env.SESSIONS || 4);

// The test's own choices; the pages have their own seeded Math.random.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A page with the game loaded, as `who` on Medium (or watching, for ''), with `store` added to its localStorage.
 * Math.random is replaced by a generator started from `seed`, so both pages deal the same game.
 */
async function boot(browser: Browser, url: string, who: string, store: Record<string, string> = {}, seed = 12345): Promise<Page> {
  // Reduced motion: the map jumps instead of gliding, since a glide is timed by animation frames, which the fake
  // clock does not pace exactly alike on two pages.
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, reducedMotion: 'reduce' });
  await page.addInitScript(
    ([store, seed]) => {
      let s = seed;
      Math.random = () => {
        s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
        return s / 0x80000000;
      };
      try {
        localStorage.setItem('edf-sound', 'off');
        // A few finished games, so Past games draws its table and not only its empty notice.
        const game = (o: object) => ({
          at: Date.UTC(2025, 5, 1),
          mode: 'Hard',
          lv: 2,
          faction: 'french',
          name: 'French',
          color: '#3a6bc4',
          result: 'win',
          how: 'Early victory',
          turns: 61,
          peak: 30,
          peakShare: 0.42,
          final: 28,
          captured: 22,
          lost: 5,
          won: 31,
          lostB: 9,
          wars: 4,
          betrayals: 0,
          hegTurns: 12,
          ...o,
        });
        localStorage.setItem(
          'edf-past',
          JSON.stringify([
            game({}),
            game({ mode: 'Hard · Cunning', name: 'Turks & Co', result: 'loss', how: 'Destroyed', betrayals: 2 }),
            game({ mode: 'Easy', result: 'surrender', how: '', turns: 14 }),
          ]),
        );
        for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v);
      } catch {}
    },
    [store, seed] as const,
  );
  page.on('dialog', (d) => d.accept()); // confirm(): yes, on both pages
  // No web fonts on either page (Google Fonts on the legacy one, bundled files on the app), so both lay out
  // text with the same fallback font from the start.
  await page.route(/fonts\.(googleapis|gstatic)\.com|\.woff2?(\?|$)/, (r) => r.abort());
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
  await page.goto(url);
  await page.clock.runFor(1500);
  if (who) {
    await page.selectOption('#who', who);
    await page.selectOption('#diff', 'medium');
    await page.click('#newBtn');
    await page.clock.runFor(1000);
  }
  return page;
}

/** Every region of the page, as normalised HTML. Runs in the page. */
function snapshot(): Record<string, string> {
  const norm = (el: Element): string => {
    const tag = el.tagName.toLowerCase();
    const attrs: string[] = [];
    for (const a of Array.from(el.attributes)) {
      // Preact sets these as properties; the live state is recorded below instead.
      if (a.name === 'checked' || a.name === 'selected') continue;
      let v = a.value;
      // Pixel positions to the whole pixel: text split into several nodes is not kerned across them, which can
      // move a measured position by a fraction of a pixel. Percentages to two places: Chrome keeps the last digit
      // of one parsed from a style attribute differently from one set through element.style, as Preact does.
      // An empty style is no style: Preact leaves style="" behind when it takes a style away.
      if (a.name === 'style' && !(el as HTMLElement).style.cssText) continue;
      if (a.name === 'style')
        v = (el as HTMLElement).style.cssText
          .replace(/(-?\d+\.\d+)px/g, (_, n) => `${Math.round(Number(n))}px`)
          .replace(/(-?\d+\.\d+)%/g, (_, n) => `${Number(n).toFixed(2)}%`);
      else if (a.name === 'class') v = v.split(/\s+/).filter(Boolean).sort().join(' ');
      attrs.push(`${a.name}="${v}"`);
    }
    attrs.sort();
    // Live state that is not an attribute.
    if (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) attrs.push(`:checked=${el.checked}`);
    if (el instanceof HTMLSelectElement) attrs.push(`:value=${el.value}`);
    if (el instanceof HTMLDialogElement) attrs.push(`:open=${el.open}`);
    // Adjacent text nodes are one run of text (Preact may split what an HTML string kept whole).
    let inner = '',
      text = '';
    const flush = () => {
      inner += text.replace(/\s+/g, ' ');
      text = '';
    };
    for (const n of Array.from(el.childNodes)) {
      if (n.nodeType === 1) {
        flush();
        inner += norm(n as Element);
      } else if (n.nodeType === 3) text += n.textContent || '';
    }
    flush();
    return `<${tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}>${inner}</${tag}>`;
  };
  const out: Record<string, string> = {};
  const regions = [
    'header.bar',
    '#map',
    '#pops',
    '#rpline',
    '#tip',
    '#orders',
    '#banner',
    '#news',
    '#chart',
    '#ctip',
    '.tabs',
    '#pane',
    '#qtip',
  ];
  for (const sel of regions) {
    const el = document.querySelector(sel);
    out[sel] = el ? norm(el) : '(missing)';
  }
  for (const d of Array.from(document.querySelectorAll('dialog'))) out[`dialog#${d.id}`] = norm(d);
  out.title = document.title;
  return out;
}

/** What a player could act on now, in page order, as [kind, index within that kind, label]. Runs in the page. */
function candidates(): [string, number, string][] {
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.pointerEvents !== 'none';
  };
  const openDialog = document.querySelector('dialog[open]');
  const scope = openDialog || document;
  const out: [string, number, string][] = [];
  // A click at the middle of the element lands on it (or inside it): not covered, not off screen.
  const hit = (el: Element) => {
    const r = el.getBoundingClientRect(),
      x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
    const at = document.elementFromPoint(x, y);
    return !!at && (at === el || el.contains(at) || (el.tagName === 'INPUT' && at.tagName === 'LABEL' && at.contains(el)));
  };
  const add = (kind: string, sel: string, skip?: (el: Element) => boolean) => {
    scope.querySelectorAll(sel).forEach((el, i) => {
      if (!visible(el) || !hit(el) || (el as HTMLButtonElement).disabled || skip?.(el)) return;
      out.push([kind, i, (el.getAttribute('data-act') || el.id || el.textContent || '').trim().slice(0, 30)]);
    });
  };
  add('button', 'button', (el) => ['newBtn', 'soundBtn', 'surrender2'].includes(el.id) || el.getAttribute('data-act') === 'clearpast');
  add('radio', 'input[type=radio]');
  add('select', 'select#rto');
  if (!openDialog) add('prov', '#map .prov');
  return out;
}

async function act(page: Page, [kind, i]: [string, number, string], pick: number): Promise<void> {
  const scope = (await page.locator('dialog[open]').count()) ? page.locator('dialog[open]') : page.locator('body');
  const sel = kind === 'button' ? 'button' : kind === 'radio' ? 'input[type=radio]' : kind === 'select' ? 'select#rto' : '#map .prov';
  const el = scope.locator(sel).nth(i);
  if (kind === 'select') {
    const values = await el.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    await el.selectOption(values[pick % values.length]!);
  } else await el.click({ timeout: 2000, force: true }); // candidates() checked it is visible and hit
}

const CHROME = ['menuBtn', '+', '−', 'zoomHome', '⤢', 'surrenderBtn', 'pastBtn', 'rulesBtn', 'saveBtn', 'endTurnBtn', 'stepBtn', 'playBtn'];
function weight([kind, , label]: [string, number, string]): number {
  if (kind === 'prov') return 1.2;
  if (label.startsWith('tab-')) return 1;
  if (CHROME.includes(label)) return 0.4;
  if (label === 'surrender') return 0.2;
  return 4;
}
function weighted(cl: [string, number, string][], roll: number): [string, number, string] {
  const total = cl.reduce((t, c) => t + weight(c), 0);
  let x = roll * total;
  for (const c of cl) {
    x -= weight(c);
    if (x < 0) return c;
  }
  return cl[cl.length - 1]!;
}

function firstDiff(a: string, b: string): string {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const from = Math.max(0, i - 300);
  return `legacy: …${a.slice(from, i + 300)}…\napp:    …${b.slice(from, i + 300)}…`;
}

for (let s = 0; s < SESSIONS; s++) {
  const who = ['english', 'french', 'turks', 'polish', 'egyptians', 'danes', ''][s % 7]!;
  test(`session ${s} (${who || 'watching'})`, async ({ browser }) => {
    test.setTimeout(STEPS * 2000 + 60_000);
    const [L, A] = await Promise.all([boot(browser, LEGACY, who), boot(browser, APP, who)]);
    const errors: string[] = [];
    A.on('pageerror', (e) => errors.push(`app: ${e.message}`));
    L.on('pageerror', (e) => errors.push(`legacy: ${e.message}`));
    const r = rng(1000 + s);
    const trail: string[] = [];
    const compare = async (step: number) => {
      const [sl, sa] = await Promise.all([L.evaluate(snapshot), A.evaluate(snapshot)]);
      for (const k of Object.keys(sl)) {
        if (sl[k] !== sa[k]) {
          throw new Error(
            `step ${step}, region ${k} differs after:\n  ${trail.slice(-8).join('\n  ')}\n${firstDiff(sl[k]!, sa[k] ?? '(missing)')}`,
          );
        }
      }
      expect(Object.keys(sa).sort()).toEqual(Object.keys(sl).sort());
    };
    await compare(0);
    for (let step = 1; step <= STEPS; step++) {
      const [cl, ca] = await Promise.all([L.evaluate(candidates), A.evaluate(candidates)]);
      expect(ca, `step ${step}: the same things to click`).toEqual(cl);
      if (!cl.length) break;
      // End turn now and then, so the game moves on; otherwise mostly the game's own buttons, which reach
      // deeper (raise troops, send an army, answer a battle), and less often the tabs, the map and the chrome.
      const end = cl.findIndex((c) => c[2] === 'endTurnBtn' || c[2] === 'stepBtn');
      const c = end >= 0 && r() < 0.12 ? cl[end]! : weighted(cl, r());
      const pick = Math.floor(r() * 1000);
      trail.push(`${step}: ${c[0]} #${c[1]} ${c[2]}`);
      await Promise.all([act(L, c, pick), act(A, c, pick)]);
      // Hover is not under test: when a hover lands depends on event timing. Park the mouse in a corner.
      await Promise.all([L.mouse.move(2, 2), A.mouse.move(2, 2)]);
      const wait = c[2] === 'endTurnBtn' ? 1500 + Math.floor(r() * 4000) : 50 + Math.floor(r() * 700);
      await Promise.all([L.clock.runFor(wait), A.clock.runFor(wait)]);
      await compare(step);
    }
    if (process.env.COVER) console.log(`COVER ${trail.map((t) => t.split(' ').slice(2).join(' ')).join('|')}`);
    expect(errors).toEqual([]);
    await Promise.all([L.close(), A.close()]);
  });
}

/** Both pages' regions match, or the first difference is thrown. */
async function same(L: Page, A: Page, when: string) {
  const [sl, sa] = await Promise.all([L.evaluate(snapshot), A.evaluate(snapshot)]);
  for (const k of Object.keys(sl))
    if (sl[k] !== sa[k]) throw new Error(`${when}, region ${k} differs:\n${firstDiff(sl[k]!, sa[k] ?? '(missing)')}`);
}

// The menu's dialogs, where the monkey rarely goes: open each on purpose.
test('past games', async ({ browser }) => {
  const [L, A] = await Promise.all([boot(browser, LEGACY, 'english'), boot(browser, APP, 'english')]);
  for (const id of ['#menuBtn', '#pastBtn']) await Promise.all([L.click(id), A.click(id)]);
  const rows = await A.locator('#pastBody tr').count();
  expect(rows).toBe(4); // the header and the three games boot() leaves in storage
  await same(L, A, 'with three games');
  await Promise.all([L.click('[data-act=clearpast]'), A.click('[data-act=clearpast]')]);
  await same(L, A, 'after Clear history');
  await Promise.all([L.close(), A.close()]);
});

test('rules', async ({ browser }) => {
  const [L, A] = await Promise.all([boot(browser, LEGACY, 'polish'), boot(browser, APP, 'polish')]);
  for (const id of ['#menuBtn', '#rulesBtn']) await Promise.all([L.click(id), A.click(id)]);
  expect(await A.locator('#rulesBody h3').count()).toBe(13);
  await same(L, A, 'with the rules open');
  await Promise.all([L.close(), A.close()]);
});

// Events come from turn 25 at the earliest, further than the monkey plays: end turn after turn, with the replay
// off, answering whatever the turn asks, until three events have been announced or begun. These courts live long
// enough to see them while doing nothing, and the Polish game (seed 5) has a schism, where they choose a pope.
const ANSWERS = ['card', 'roomplay', 'drop', 'stand', 'fighton', 'endTurnBtn'];
for (const [who, seed] of [
  ['egyptians', 12345],
  ['byzantines', 12345],
  ['polish', 5],
] as const) {
  test(`events (${who}, seed ${seed})`, async ({ browser }) => {
    test.setTimeout(300_000);
    const store = { 'edf-replay': '0' };
    const [L, A] = await Promise.all([boot(browser, LEGACY, who, store, seed), boot(browser, APP, who, store, seed)]);
    const errors: string[] = [];
    A.on('pageerror', (e) => errors.push(`app: ${e.message}`));
    L.on('pageerror', (e) => errors.push(`legacy: ${e.message}`));
    const both = (f: (p: Page) => Promise<unknown>) => Promise.all([f(L), f(A)]);
    let seen = 0,
      popes = 0;
    for (let step = 0; step < 250 && seen < 3; step++) {
      if (await A.evaluate(() => (document.getElementById('cardwin') as HTMLDialogElement).open)) {
        seen++;
        await same(L, A, `event ${seen}`);
        // Under a schism, back the first pope (the choice goes through PopeChoice's own handler); else Understood.
        const pick = (await A.locator('#cardwin [data-act=pope]').count()) ? '#cardwin [data-act=pope] >> nth=0' : '#cardwinOk';
        if (pick !== '#cardwinOk') popes++;
        await both((p) => p.click(pick));
        await both((p) => p.clock.runFor(500));
        await same(L, A, `after answering event ${seen}`);
        continue;
      }
      const [cl, ca] = await Promise.all([L.evaluate(candidates), A.evaluate(candidates)]);
      expect(ca, `step ${step}: the same things to click`).toEqual(cl);
      // Answer what the map card asks (take a fortune card, make room for it, stand and fight, play on after
      // winning); otherwise end the turn.
      const c = ANSWERS.map((k) => cl.find((x) => x[2] === k)).find(Boolean);
      if (!c) break;
      await both((p) => act(p, c, 0));
      await both((p) => p.mouse.move(2, 2));
      await both((p) => p.clock.runFor(c[2] === 'endTurnBtn' ? 3000 : 300));
      await same(L, A, `step ${step} (${c[2]})`);
    }
    expect(seen, 'events seen').toBe(3);
    if (who === 'polish') expect(popes, 'a pope chosen in the schism').toBe(1);
    expect(errors).toEqual([]);
    await both((p) => p.close());
  });
}

// The chart reads a turn under the pointer, and picks out the court under the pointer in the standings. The monkey
// never hovers (the pointer jumps to what it clicks), so hover here on purpose, after a few turns.
test('chart', async ({ browser }) => {
  const store = { 'edf-replay': '0' };
  const [L, A] = await Promise.all([boot(browser, LEGACY, 'french', store), boot(browser, APP, 'french', store)]);
  const both = (f: (p: Page) => Promise<unknown>) => Promise.all([f(L), f(A)]);
  await both((p) => p.click('[data-act=card] >> nth=0')); // the start card
  for (let i = 0; i < 8; i++) {
    await both((p) => p.click('#endTurnBtn'));
    await both((p) => p.clock.runFor(1500));
  }
  await same(L, A, 'after eight turns');
  await both((p) => p.locator('#chart').scrollIntoViewIfNeeded()); // it sits below the fold
  const box = (await A.locator('#chart').boundingBox())!;
  for (const fx of [0.1, 0.45, 0.8, 0.99]) {
    await both((p) => p.mouse.move(box.x + box.width * fx, box.y + box.height / 2));
    await same(L, A, `hovering the chart at ${fx}`);
  }
  await both((p) => p.mouse.move(2, 2));
  await same(L, A, 'after leaving the chart');
  await both((p) => p.click('#tab-standings'));
  await both((p) => p.hover('#pane tr[data-f] >> nth=2'));
  await same(L, A, 'hovering a court in the standings');
  await both((p) => p.mouse.move(2, 2));
  await same(L, A, 'after leaving the standings');
  await both((p) => p.close());
});

// The tip that follows the pointer over the map, province by province.
test('map hover', async ({ browser }) => {
  const [L, A] = await Promise.all([boot(browser, LEGACY, 'spanish'), boot(browser, APP, 'spanish')]);
  const both = (f: (p: Page) => Promise<unknown>) => Promise.all([f(L), f(A)]);
  for (const i of [0, 7, 19, 33, 48, 60]) {
    const box = await A.locator(`#map .prov[data-i="${i}"]`).boundingBox();
    if (!box) continue;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (!(await A.evaluate(([x, y, i]) => document.elementFromPoint(x, y)?.getAttribute('data-i') === String(i), [x, y, i] as const)))
      continue; // the middle of its box is another province, or under the card
    await both((p) => p.mouse.move(x, y));
    await same(L, A, `hovering province ${i}`);
    expect(await A.locator('#tip').isHidden()).toBe(false);
  }
  await both((p) => p.mouse.move(2, 2));
  await same(L, A, 'after leaving the map');
  await both((p) => p.close());
});
