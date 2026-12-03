// Visual regression: drives the game through a fixed script and compares each screen with the
// baseline captured from the legacy page (legacy/index.html). The script only uses element ids,
// data-act hooks and .prov[data-i] map paths, which the modernized UI keeps.
//
// Determinism: Math.random is replaced with a seeded generator before the page loads (so the game
// seed and the sound noise are fixed) and Playwright's fake clock drives every timer and animation.
//   npm run test:visual            compare the app with the baseline
//   npm run test:visual:baseline   re-capture the baseline from legacy/index.html
import { expect, type Page, test } from '@playwright/test';

async function boot(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let s = 12345;
    Math.random = () => {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      return s / 0x80000000;
    };
    try {
      localStorage.setItem('edf-record', '0');
      localStorage.setItem('edf-sound', 'off');
    } catch {}
  });
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z')); // time moves only through runFor
  await page.goto('./');
  await page.clock.runFor(1500);
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page: Page, name: string, ms = 600): Promise<void> {
  await page.clock.runFor(ms);
  await expect(page).toHaveScreenshot(`${name}.png`);
}

/** Starts a game as the English on Easy and takes the first card offered. */
async function startAsEnglish(page: Page): Promise<void> {
  await page.selectOption('#who', 'english');
  await page.selectOption('#diff', 'easy');
  await page.click('#newBtn');
  await page.clock.runFor(1000);
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1400, height: 1000 } });

  test('watching the computer, menu open', async ({ page }) => {
    await boot(page);
    await shot(page, 'watch-menu');
    await page.click('#rulesBtn');
    await shot(page, 'rules');
  });

  test('a game as the English', async ({ page }) => {
    await boot(page);
    await startAsEnglish(page);
    await shot(page, 'start-card-offer');

    await page.locator('[data-act="card"]').first().click();
    await shot(page, 'command-pane');

    await page.locator('.prov[data-i="2"]').click({ force: true }); // Mercia
    await shot(page, 'province-card');

    await page.locator('[data-act="recruitdlg"]').first().click();
    await shot(page, 'recruit-dialog');
    await page.keyboard.press('Escape');

    for (const tab of ['provinces', 'cards', 'standings', 'chronicle', 'diplomacy']) {
      await page.click(`#tab-${tab}`);
      await shot(page, `tab-${tab}`, 300);
    }

    for (let t = 0; t < 6; t++) {
      // Take any card offered, then end the turn and let the replay play out.
      const card = page.locator('[data-act="card"]').first();
      if (await card.count()) await card.click();
      await page.click('#endTurnBtn');
      await page.clock.runFor(20000);
      const stand = page.locator('[data-act="stand"]').first();
      for (let n = 0; n < 10 && (await stand.count()); n++) {
        await stand.click();
        await page.clock.runFor(5000);
      }
    }
    await shot(page, 'after-six-turns');
    await page.click('#tab-chronicle');
    await shot(page, 'chronicle-after-six-turns', 300);

    await page.click('#menuBtn');
    await page.click('#saveBtn');
    await shot(page, 'save-load');
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('start a game on a phone', async ({ page }) => {
    await boot(page);
    await shot(page, 'phone-watch');
    await page.click('#menuBtn');
    await shot(page, 'phone-menu');
    await startAsEnglish(page);
    await shot(page, 'phone-start');
  });
});
