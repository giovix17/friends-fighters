import { expect, test } from '@playwright/test';

test('boots the 3D arena and exposes working round controls', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
  await expect(page.locator('.player-status .fighter-name')).toContainText('GIOVANNI');
  await expect(page.locator('.cpu-status .fighter-name')).toContainText('BIG ANTONIO');
  await expect(page.locator('#player-health')).toHaveCSS('width', /.+/);

  await page.keyboard.press('KeyD');
  await page.keyboard.press('KeyJ');
  await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyL');
  await page.keyboard.press('KeyW');
  await page.keyboard.press('KeyR');

  await page.getByRole('button', { name: /RICOMINCIA/i }).click();
  await expect(page.locator('#round-timer')).toHaveText('60');
  expect(pageErrors).toEqual([]);
});