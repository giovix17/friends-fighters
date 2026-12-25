import { expect, test } from '@playwright/test';

test('boots the 3D arena and exposes working round controls', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
  await expect(page.locator('.player-status .fighter-name')).toContainText('GIOVANNI');
  await expect(page.locator('.cpu-status .fighter-name')).toContainText('BIG ANTONIO');
  await expect(page.locator('#player-health')).toHaveCSS('width', /.+/);

  await page.keyboard.press('d');
  await page.keyboard.press('j');
  await page.keyboard.press('k');
  await page.keyboard.press('l');
  await page.keyboard.press('w');
  await page.keyboard.press('r');

  await page.getByRole('button', { name: /RICOMINCIA/i }).click();
  await expect(page.locator('#round-timer')).toHaveText('60');
  expect(pageErrors).toEqual([]);
});