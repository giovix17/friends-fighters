import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('arcade flow: menu → mode → fighters → stage → VS → fight', async ({ page }) => {
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await mkdir('test-results/screenshots',{recursive:true});
 await page.goto('/');
 await expect(page.locator('#arcade-flow')).toBeVisible();
 await expect(page.getByRole('heading',{name:/FRIENDS.*FIGHTERS/i})).toBeVisible();
 await page.getByRole('button',{name:/GIOCA/}).click();
 await page.getByRole('button',{name:/ARCADE/}).click();
 await expect(page.getByRole('heading',{name:/SCEGLI IL TUO FIGHTER/})).toBeVisible();
 await page.getByRole('button',{name:'CPU',exact:true}).click();
 await page.locator('[data-choice="giovanni"]').click();
 await page.getByRole('button',{name:/PLAYER/}).click();
 await page.locator('[data-choice="albi-sani"]').click();
 await page.getByRole('button',{name:/CONFERMA COMBATTENTI/}).click();
 await expect(page.getByRole('heading',{name:/SELEZIONA L’ARENA/})).toBeVisible();
 await page.locator('[data-choice="piazza-delle-ancore"]').click();
 await expect(page.locator('.vs-panel')).toBeVisible();
 await expect(page.locator('.vs-duel')).toContainText('GIOVANNI');
 await expect(page.locator('.vs-stage')).toContainText('PIAZZA DELLE ANCORE');
 await expect(page.locator('.vs-duel')).toContainText('ALBI-SANI');
 await page.getByRole('button',{name:/FIGHT!/}).click();
 await expect(page.locator('#arcade-flow')).toBeHidden();
 await expect(page.locator('#game-canvas canvas')).toBeVisible();
 await expect(page.locator('#round-timer')).toHaveText('60');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage','piazza-delle-ancore');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage-background','/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage-texture-applied','true');
 // The stage loader resolves after the WebP decode and texture assignment; wait for two
 // animation frames so the renderer has presented the updated backdrop before capture.
 await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-player-fighter','albi-sani');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-cpu-fighter','giovanni');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-albi-sprite-orientation','uv-repeat-y-negative');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-albi-sprite-scale-y','3.15');
 await expect(page.locator('#game-canvas canvas')).toBeVisible();
 const albiSpriteResponses = await Promise.all(['idle','walk','run','punch','kick','special','hit','knockdown','victory'].map(pose => page.request.get(`/assets/sprites/albi-sani/${pose}.webp`)));
 expect(albiSpriteResponses.map(response => response.status())).toEqual([200,200,200,200,200,200,200,200,200]);
 expect(albiSpriteResponses.every(response => response.headers()['content-type']?.includes('image/webp'))).toBe(true);
 const spritePipeline = await page.evaluate(() => {
  const canvas = document.querySelector('#game-canvas');
  return { stage: canvas?.getAttribute('data-active-stage'), background: canvas?.getAttribute('data-active-stage-background') };
 });
 expect(spritePipeline).toEqual({stage:'piazza-delle-ancore',background:'/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp'});
 for (const pose of ['idle','walk','run','punch','kick','special','hit','knockdown','victory']) {
  const alpha = await page.evaluate(async (path) => {
   const response = await fetch(path); const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none' });
   const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
   const context = canvas.getContext('2d'); if (!context) throw new Error('Canvas 2D unavailable for sprite alpha check');
   context.drawImage(bitmap, 0, 0); bitmap.close();
   const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
   let transparent = 0; let opaque = 0;
   for (let i = 3; i < pixels.length; i += 4) { if (pixels[i] === 0) transparent++; if (pixels[i] === 255) opaque++; }
   return { transparent, opaque };
  }, `/assets/sprites/albi-sani/${pose}.webp`);
  expect(alpha.transparent, `${pose}.webp should contain genuinely transparent pixels`).toBeGreaterThan(0);
  expect(alpha.opaque, `${pose}.webp should retain visible artwork`).toBeGreaterThan(0);
 }

 const piazzaBackground = await page.request.get('/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp');
 expect(piazzaBackground.status()).toBe(200);
 expect(piazzaBackground.headers()['content-type']).toContain('image/webp');
 await expect(page.locator('.player-status .fighter-name')).toContainText('ALBI-SANI');
 await expect(page.locator('.cpu-status .fighter-name')).toContainText('GIOVANNI');
 await expect(page.locator('.player-status .fighter-name')).toContainText('ALBI-SANI');
 await page.screenshot({path:'test-results/screenshots/arcade-fight.png',fullPage:true});
 expect(errors).toEqual([]);
});

test('keeps touch controls usable below 720px', async ({ page }) => {
 await page.setViewportSize({width:360,height:780});await page.goto('/');
 await expect(page.locator('#arcade-flow')).toBeVisible();
 await page.getByRole('button',{name:/GIOCA/}).click();await page.getByRole('button',{name:/ARCADE/}).click();
 await expect(page.locator('.arcade-grid')).toBeVisible();
 await expect(page.locator('.arcade-flow')).toBeInViewport();
 await page.getByRole('button',{name:/PLAYER/}).click();
 await expect(page.locator('[data-choice="albi-sani"]')).toBeEnabled();
});
