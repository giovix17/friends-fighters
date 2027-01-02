import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 750 }, hasTouch: true, isMobile: true });

const click = (page: Page, selector: string) => page.locator(selector).evaluate((element) => (element as HTMLElement).click());
const scale = (page: Page) => page.evaluate(() => window.visualViewport!.scale);

/** Two fingers spreading apart, as two thumbs on the controls can be read by the browser. */
async function pinch(page: Page, x: number, y: number) {
  const session = await page.context().newCDPSession(page);
  const fingers = (apart: number) => [{ x: x - apart, y, id: 1 }, { x: x + apart, y, id: 2 }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(20) });
  for (let apart = 30; apart <= 160; apart += 10) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(apart) });
    await page.waitForTimeout(16);
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
  await page.waitForTimeout(300);
}

test('fast taps never zoom the page, in the menus or in a fight', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="play"]').waitFor();
  await pinch(page, 195, 300);
  expect(await scale(page), 'menu').toBe(1);

  for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(page, selector);
  await click(page, '[data-action="skip"]').catch(() => {});
  await expect(page.locator('#arcade-flow')).toBeHidden();
  await pinch(page, 195, 250);
  expect(await scale(page), 'arena').toBe(1);
  await pinch(page, 195, 720);
  expect(await scale(page), 'controls').toBe(1);

  // Safari on iPhone zooms through its own gesture events, whatever the CSS says.
  const cancelled = await page.evaluate(() => !document.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true })));
  expect(cancelled, 'gesturestart').toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('pan-x pan-y');
});
