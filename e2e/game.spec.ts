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

  await expect(page.locator('#round-number')).toHaveText('01');
  await expect(page.locator('#score-line')).toHaveText('0 — 0');

  await page.getByRole('button', { name: /Metti in pausa/i }).click();
  await expect(page.locator('#round-message span')).toHaveText('PAUSA');
  await page.getByRole('button', { name: /Riprendi partita/i }).click();
  await page.getByRole('button', { name: /Disattiva audio/i }).click();
  await expect(page.getByRole('button', { name: /Attiva audio/i })).toBeVisible();
  await page.getByRole('button', { name: /Attiva audio/i }).click();

  await page.getByRole('button', { name: /Cambia difficoltà CPU/i }).click();
  await expect(page.getByRole('button', { name: /Difficoltà CPU: hard/i })).toBeVisible();
  await page.getByRole('button', { name: /Difficoltà CPU: hard/i }).click();
  await expect(page.getByRole('button', { name: /Difficoltà CPU: easy/i })).toBeVisible();
  await page.getByRole('button', { name: /NUOVO MATCH/i }).click();
  await expect(page.locator('#round-timer')).toHaveText('60');
  await expect(page.locator('#round-number')).toHaveText('01');
  expect(pageErrors).toEqual([]);
});

test('keeps touch controls usable on a narrow phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
  for (const key of ['a', 'd', 'w', 'j', 'k', 'l']) {
    await expect(page.locator(`[data-key="${key}"]`)).toBeVisible();
  }
  await expect(page.locator('.mobile-controls')).toHaveCSS('display', 'grid');
});
