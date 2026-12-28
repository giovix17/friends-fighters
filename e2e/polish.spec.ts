import { expect, test, type Page } from '@playwright/test';

const click = (page: Page, selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
const boxes = (page: Page, selector: string) => page.locator(selector).evaluateAll((elements) => elements
  .filter((element) => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
  .map((element) => { const b = element.getBoundingClientRect(); return { name: element.textContent!.trim() || element.id || element.className, left: b.left, top: b.top, right: b.right, bottom: b.bottom }; }));
type Box = Awaited<ReturnType<typeof boxes>>[number];
const overlap = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

async function toFight(page: Page, fighter = 'enzo') {
  await page.goto('/');
  for (const selector of ['[data-action="play"]', '[data-action="mode"]', `[data-choice="${fighter}"]`, '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(page, selector);
  await click(page, '[data-action="skip"]').catch(() => {});
  await expect(page.locator('#arcade-flow')).toBeHidden();
}

for (const viewport of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
  test.describe(`phone held sideways · ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('the menu title keeps its two words apart and fits', async ({ page }) => {
      await page.goto('/');
      const title = page.locator('.arcade-logo h1');
      expect(await title.evaluate((h) => (h as HTMLElement).innerText)).toMatch(/FRIENDS\s+FIGHTERS/);
      expect(await title.evaluate((h) => h.getBoundingClientRect().right <= h.closest('.arcade-panel')!.getBoundingClientRect().right)).toBe(true);
    });

    test('move buttons stay off the arena and on the screen', async ({ page }) => {
      await toFight(page);
      const [arena] = await boxes(page, '.arena-frame');
      const moves = await boxes(page, '.pad-moves button');
      expect(moves).toHaveLength(4);
      expect(moves.filter((move) => overlap(move, arena)).map((move) => move.name)).toEqual([]);
      for (const move of moves) expect(move.left >= 0 && move.right <= viewport.width && move.bottom <= viewport.height, move.name).toBe(true);
      const others = await boxes(page, '.stick, .pad-face button');
      expect(moves.flatMap((move) => others.filter((other) => overlap(move, other)).map((other) => `${move.name} / ${other.name}`))).toEqual([]);
      // The arena stays the main thing on screen.
      expect(arena.right - arena.left).toBeGreaterThan(viewport.width * 0.9);
      expect(arena.bottom - arena.top).toBeGreaterThan(viewport.height * 0.75);
    });
  });
}

for (const [name, viewport] of [['portrait', { width: 390, height: 750 }], ['small', { width: 360, height: 640 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`the arena label keeps clear of FIGHT on the versus screen · ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(page, selector);
    const [label] = await boxes(page, '.vs-stage');
    const [fight] = await boxes(page, '.vs-panel .arcade-skip');
    const gap = Math.max(fight.left - label.right, label.left - fight.right, fight.top - label.bottom, label.top - fight.bottom);
    expect(gap).toBeGreaterThanOrEqual(8);
  });
}

test('the menu offers to play first and keeps the options folded away', async ({ page }) => {
  await page.goto('/');
  const [play] = await boxes(page, '[data-action="play"]');
  const [options] = await boxes(page, '.arcade-options summary');
  expect(play.bottom).toBeLessThanOrEqual(options.top);
  await expect(page.locator('#music-toggle')).toBeHidden();
  await page.locator('.arcade-options summary').click();
  for (const id of ['#music-toggle', '#hazard-toggle', '#nsfw-audio']) await expect(page.locator(id)).toBeVisible();
  await page.locator('#hazard-toggle').uncheck();
  await page.reload();
  await page.locator('.arcade-options summary').click();
  await expect(page.locator('#hazard-toggle')).not.toBeChecked();
});

/** A panel and its buttons must be wholly on screen: nothing cut at the edges. */
for (const [name, viewport] of [['desktop', { width: 1280, height: 800 }], ['short laptop', { width: 1280, height: 650 }], ['portrait', { width: 390, height: 750 }], ['small', { width: 360, height: 640 }], ['landscape', { width: 844, height: 390 }], ['small landscape', { width: 667, height: 375 }]] as const) {
  test.describe(`panels on screen · ${name}`, () => {
  // Sideways sizes are phones: touch changes the layout.
  test.use({ viewport, hasTouch: name !== 'desktop' && name !== 'short laptop', isMobile: name !== 'desktop' && name !== 'short laptop' });
  test(`menu and versus panels are not cut off · ${name}`, async ({ page }) => {
    await page.goto('/');
    const whole = async (inside: string) => {
      await page.waitForTimeout(300);
      const [panel] = await boxes(page, '.arcade-panel');
      expect(panel.top, `${inside} panel top`).toBeGreaterThanOrEqual(-1);
      expect(panel.bottom, `${inside} panel bottom`).toBeLessThanOrEqual(viewport.height + 1);
      for (const item of await boxes(page, inside)) {
        expect(item.bottom, `${item.name} bottom`).toBeLessThanOrEqual(panel.bottom + 1);
        expect(item.top, `${item.name} top`).toBeGreaterThanOrEqual(panel.top - 1);
      }
    };
    await whole('.arcade-actions button, .arcade-options summary');
    for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(page, selector);
    await whole('.vs-panel .arcade-skip, .vs-panel .vs-fighter b');
  });
  });
}
