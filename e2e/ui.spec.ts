import { expect, test, type Page } from '@playwright/test';

const click = (page: Page, selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
const timer = async (page: Page) => Number(await page.locator('#round-timer').textContent());
/** Game time runs slower than the clock on a busy machine: wait for the timer, never for a fixed delay. */
const untilTimerBelow = (page: Page, value: number) => expect.poll(() => timer(page), { timeout: 30_000 }).toBeLessThan(value);
async function fromSelectionToFight(page: Page) {
  await click(page, '[data-action="fighters-next"]');
  await click(page, '[data-choice="dop"]');
  await click(page, '[data-action="skip"]').catch(() => {});
  await expect(page.locator('#arcade-flow')).toBeHidden();
}
async function startFight(page: Page) {
  await page.goto('/');
  await click(page, '[data-action="play"]');
  await click(page, '[data-action="mode"]');
  await fromSelectionToFight(page);
}
/** A fresh round: full bars, full time, nothing left over, and a clock that runs once. */
async function expectCleanRound(page: Page) {
  await expect(page.locator('#pause-menu')).toBeHidden();
  await expect(page.locator('#player-health-text')).toHaveText('250 / 250');
  await expect(page.locator('#cpu-health-text')).toHaveText('250 / 250');
  await expect(page.locator('#player-super-text')).toHaveText('SUPER 0%');
  expect(await timer(page)).toBeGreaterThanOrEqual(58);
  await expect(page.locator('#fx-layer .damage, #fx-layer .flash, #fx-layer .cutin')).toHaveCount(0);
  // Two game seconds cannot pass in much less than two real ones: a second loop left running would.
  const before = await timer(page);
  const from = Date.now();
  await untilTimerBelow(page, before - 1);
  expect(Date.now() - from).toBeGreaterThan(900);
}

test('the pause menu freezes the fight and every way out leaves nothing behind', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startFight(page);
  await page.keyboard.press('j');
  await untilTimerBelow(page, 60);
  await page.keyboard.press('Escape');
  const menu = page.locator('#pause-menu');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button')).toHaveText(['Riprendi', 'Ricomincia round', 'Selezione personaggio', 'Menu principale']);
  const frozen = () => page.evaluate(() => ['#round-timer', '#player-health-text', '#cpu-health-text', '#player-super-text', '#cpu-super-text'].map((id) => document.querySelector(id)!.textContent));
  const before = await frozen();
  await page.keyboard.press('j');
  await page.waitForTimeout(2000);
  expect(await frozen()).toEqual(before);

  await menu.getByRole('button', { name: 'Riprendi' }).click();
  await expect(menu).toBeHidden();
  await untilTimerBelow(page, Number(before[0]));

  await page.locator('#pause').click();
  await menu.getByRole('button', { name: 'Ricomincia round' }).click();
  await expectCleanRound(page);

  await page.locator('#pause').click();
  await menu.getByRole('button', { name: 'Selezione personaggio' }).click();
  await expect(page.getByRole('heading', { name: /SCEGLI IL TUO FIGHTER/ })).toBeVisible();
  await expect(menu).toBeHidden();
  const idle = await frozen();
  await page.waitForTimeout(1500);
  expect(await frozen()).toEqual(idle);
  await fromSelectionToFight(page);
  await expectCleanRound(page);

  await page.locator('#pause').click();
  await menu.getByRole('button', { name: 'Menu principale' }).click();
  await expect(page.locator('[data-action="play"]')).toBeVisible();
  await expect(menu).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await click(page, '[data-action="play"]');
  await click(page, '[data-action="mode"]');
  await fromSelectionToFight(page);
  await expectCleanRound(page);
  expect(errors).toEqual([]);
});

/** Visible buttons under 44px and visible texts under 11px. */
const tooSmall = (page: Page) => page.evaluate(() => {
  const shown = (element: Element) => {
    const box = element.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) return false;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
    }
    // Covered by a menu on top: not part of this screen.
    const flow = document.querySelector<HTMLElement>('#arcade-flow');
    return !flow || flow.hidden || flow.contains(element);
  };
  const found: string[] = [];
  for (const element of document.querySelectorAll('button, summary, [role="button"], input[type="checkbox"]')) {
    if (!shown(element)) continue;
    const target = element instanceof HTMLInputElement ? element.closest('label')! : element;
    const box = target.getBoundingClientRect();
    if (box.width < 43.5 || box.height < 43.5) found.push(`target ${Math.round(box.width)}x${Math.round(box.height)} "${(target.textContent || target.getAttribute('aria-label') || '').trim().slice(0, 24)}"`);
  }
  for (const element of document.querySelectorAll('body *')) {
    const own = [...element.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim()).map((n) => n.textContent!.trim()).join(' ');
    if (!own || !shown(element)) continue;
    const size = parseFloat(getComputedStyle(element).fontSize);
    if (size < 10.95) found.push(`text ${size.toFixed(1)}px "${own.slice(0, 24)}"`);
  }
  return [...new Set(found)];
});

for (const [name, viewport] of [['portrait', { width: 390, height: 750 }], ['small', { width: 360, height: 640 }], ['landscape', { width: 844, height: 390 }]] as const) {
  test.describe(`touch sizes · ${name}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test('every target is at least 44px and every text at least 11px', async ({ page }) => {
      test.setTimeout(240_000);
      const problems: Record<string, string[]> = {};
      const check = async (screen: string) => {
        await page.waitForTimeout(250);
        const found = await tooSmall(page);
        if (found.length) problems[screen] = found;
      };
      await page.goto('/');
      await check('menu');
      await click(page, '[data-action="controls"]'); await check('controls');
      await click(page, '[data-action="menu"]');
      await click(page, '[data-action="play"]'); await check('mode');
      await click(page, '[data-action="mode"]'); await check('fighters');
      await click(page, '[data-action="fighters-next"]'); await check('stages');
      await click(page, '[data-choice="dop"]'); await check('versus');
      await click(page, '[data-action="skip"]').catch(() => {});
      await expect(page.locator('#arcade-flow')).toBeHidden();
      await page.waitForTimeout(1200); await check('fight');
      await page.locator('#pause').click(); await check('pause');
      await page.locator('#pause-menu').getByRole('button', { name: 'Riprendi' }).click();
      // The end screens: an idle player against the hard CPU loses two rounds.
      if (name === 'portrait') {
        await page.keyboard.press('3');
        await expect(page.locator('#next-round')).toBeVisible({ timeout: 90_000 });
        await check('round end');
        await click(page, '#next-round');
        await expect(page.locator('[data-action="rematch"]')).toBeVisible({ timeout: 100_000 });
        await check('match end');
      }
      expect(problems).toEqual({});
    });
  });
}
