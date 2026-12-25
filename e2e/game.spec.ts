import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('boots the 2.5D sprite arena and exposes working round controls', async ({ page }) => {
  const pageErrors: string[] = [];
  const criticalConsole: string[] = [];
  const assetWarnings: string[] = [];
  const spriteAssetResponses: Array<{ url: string; status: number }> = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    if (response.url().includes('/assets/sprites/') && (response.url().endsWith('.svg') || response.url().endsWith('/atlas.webp')) && response.headers()['content-type']?.startsWith('image/')) spriteAssetResponses.push({ url: response.url(), status: response.status() });
  });
  page.on('console', message => {
    const text = message.text();
    if (message.type() === 'error' && /webgl|gltf|glb|context lost|shader|failed to load/i.test(text)) criticalConsole.push(text);
    if (/BUDGET POLIGONALE SUPERATO|fallback su Special|costume .* non disponibile|clip obbligatorie mancanti/i.test(text)) assetWarnings.push(text);
  });

  await mkdir('test-results/screenshots',{recursive:true});
  await page.goto('/');
  await expect(page.locator('#main-menu')).toBeVisible();
  await expect(page.locator('#asset-status')).toHaveText('HD SPRITE: OK · 2/2');
  await expect.poll(() => spriteAssetResponses.filter(asset => asset.url.endsWith('.svg')).length).toBeGreaterThanOrEqual(8);
  expect(spriteAssetResponses.every(asset => asset.status === 200)).toBe(true);
  const hasGiovanniAtlas = spriteAssetResponses.some(asset => asset.url.endsWith('/atlas.webp'));
  expect(hasGiovanniAtlas || spriteAssetResponses.filter(asset => asset.url.endsWith('.svg')).length === 16).toBe(true);
  await page.screenshot({path:'test-results/screenshots/main-menu.png',fullPage:true});
  await page.getByRole('button',{name:'PERSONAGGI / COSTUMI'}).click();await expect(page.locator('#roster-name')).toContainText('GIOVANNI');await page.locator('[data-slot="player"]').click();await page.locator('[data-fighter="big-antonio"]').click();await expect(page.locator('.player-status .fighter-name')).toContainText('BIG ANTONIO');await expect(page.locator('#roster-description')).toContainText('Corporatura robusta');await page.locator('#costume-select').selectOption('chef');
  await expect(page.locator('#costume-select')).toHaveValue('chef');
  await expect(page.locator('#costume-status')).not.toHaveText('Costume base. Le varianti richiedono mesh modulari nel GLB aggiornato.');
  await page.locator('[data-slot="cpu"]').click();await page.locator('[data-fighter="giovanni"]').click();await expect(page.locator('.cpu-status .fighter-name')).toContainText('GIOVANNI');await page.locator('#roster-back').click();
  await page.getByRole('button',{name:'GIOCA'}).click();await expect(page.locator('#main-menu')).toBeHidden();await expect(page.locator('#game-canvas canvas')).toBeVisible();
  await expect(page.locator('.player-status .fighter-name')).toContainText('BIG ANTONIO');
  await expect(page.locator('.cpu-status .fighter-name')).toContainText('GIOVANNI');
  await expect(page.locator('#player-health')).toHaveCSS('width', /.+/);
  await page.screenshot({path:'test-results/screenshots/fight-start.png',fullPage:true});await page.keyboard.down('d');await page.waitForTimeout(1600);await page.keyboard.up('d');await page.keyboard.press('j');await page.keyboard.press('k');await page.screenshot({path:'test-results/screenshots/combat-vfx-hud.png',fullPage:true});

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
  await page.getByRole('button', { name: /Disattiva audio/i }).click({ force: true });
  await expect(page.getByRole('button', { name: /Attiva audio/i })).toBeVisible();
  await page.getByRole('button', { name: /Attiva audio/i }).click();

  await page.getByRole('button', { name: /Cambia difficoltà CPU/i }).click();
  await expect(page.getByRole('button', { name: /Difficoltà CPU: hard/i })).toBeVisible();
  await page.getByRole('button', { name: /Difficoltà CPU: hard/i }).click();
  await expect(page.getByRole('button', { name: /Difficoltà CPU: easy/i })).toBeVisible();
  await page.getByRole('button', { name: /NUOVO MATCH/i }).click({ force: true });
  await expect(page.locator('#round-timer')).toHaveText('60');
  await expect(page.locator('#round-number')).toHaveText('01');
  expect(pageErrors).toEqual([]);
  expect(criticalConsole).toEqual([]);
  expect(assetWarnings).toEqual([]);
});

test('keeps touch controls usable on a narrow phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');await page.getByRole('button',{name:'GIOCA'}).click();
  await expect(page.locator('#game-canvas canvas')).toBeVisible();
  await expect(page.locator('#asset-status')).toHaveText('HD SPRITE: OK · 2/2');
  for (const key of ['a', 'd', 'w', 'j', 'k', 'l']) {
    await expect(page.locator(`[data-key="${key}"]`)).toBeVisible();
  }
  await expect(page.locator('.mobile-controls')).toHaveCSS('display', 'grid');
});
