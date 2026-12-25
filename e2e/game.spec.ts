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
 const albiSpriteResponses = await Promise.all(['idle','walk','run','punch','kick','special','hit','knockdown','victory'].map(pose => page.request.get(`/assets/sprites/albi-sani/${pose}.webp`)));
 expect(albiSpriteResponses.map(response => response.status())).toEqual([200,200,200,200,200,200,200,200,200]);
 expect(albiSpriteResponses.every(response => response.headers()['content-type']?.includes('image/webp'))).toBe(true);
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
