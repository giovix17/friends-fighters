import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

test('arcade flow: menu → mode → fighters → stage → VS → fight', async ({ page }) => {
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await mkdir('test-results/screenshots',{recursive:true});
 await page.goto('/', { waitUntil: 'domcontentloaded' });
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
 await page.locator('[data-action="skip"]').evaluate(button => (button as HTMLButtonElement).click());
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
 await page.setViewportSize({width:360,height:780});await page.goto('/', { waitUntil: 'domcontentloaded' });
 await expect(page.locator('#arcade-flow')).toBeVisible();
 await page.getByRole('button',{name:/GIOCA/}).click();await page.getByRole('button',{name:/ARCADE/}).click();
 await expect(page.locator('.arcade-grid')).toBeVisible();
 await expect(page.locator('.arcade-flow')).toBeInViewport();
 await page.getByRole('button',{name:/PLAYER/}).click();
 await expect(page.locator('[data-choice="albi-sani"]')).toBeEnabled();
});


test('card portrait falls back when its image request fails', async ({ page }) => {
 await page.route('**/assets/sprites/albi-sani/idle.webp', route => route.abort());
 await page.goto('/', { waitUntil: 'domcontentloaded' });
 await page.getByRole('button',{name:/GIOCA/}).click();
 await page.getByRole('button',{name:/ARCADE/}).click();
 const image=page.locator('[data-choice="albi-sani"] img');
 await image.evaluate(element => { (element as HTMLImageElement).loading='eager'; });
 await expect(page.locator('[data-choice="albi-sani"] .portrait-placeholder')).toBeVisible();
});

async function enterDefaultFight(page: import('@playwright/test').Page) {
 await page.getByRole('button',{name:/GIOCA/}).click();
 await page.getByRole('button',{name:/ARCADE/}).click();
 await page.getByRole('button',{name:/CONFERMA COMBATTENTI/}).click();
 await page.locator('[data-choice="la-cucina"]').click();
 await expect(page.locator('.vs-panel')).toBeVisible();
 await page.locator('[data-action="skip"]').evaluate(button => (button as HTMLButtonElement).click());
 await expect(page.locator('#arcade-flow')).toBeHidden();
}

test('mute UI is connected and NSFW intro requires explicit consent', async ({ page }) => {
 let blockedIntroRequests=0;
 await page.route('**/assets/audio/giovanni/intro.mp3', async route => { blockedIntroRequests++; await route.abort(); });
 const manifestLoaded=page.waitForResponse(response => response.url().endsWith('/assets/audio/giovanni/manifest.json'));
 await page.goto('/', { waitUntil: 'domcontentloaded' });
 await manifestLoaded;
 await expect(page.locator('#nsfw-audio')).not.toBeChecked();
 await enterDefaultFight(page);
 await page.locator('#sound').click();
 await expect(page.locator('#sound')).toHaveAttribute('aria-label','Attiva audio');
 await page.locator('#sound').click();
 await expect(page.locator('#sound')).toHaveAttribute('aria-label','Disattiva audio');
 await page.waitForTimeout(100);
 expect(blockedIntroRequests).toBe(0);

 const consentPage=await page.context().newPage();
 let consentIntroRequests=0;
 await consentPage.route('**/assets/audio/giovanni/intro.mp3', async route => { consentIntroRequests++; await route.abort(); });
 const consentManifest=consentPage.waitForResponse(response => response.url().endsWith('/assets/audio/giovanni/manifest.json'));
 await consentPage.goto('/', { waitUntil: 'domcontentloaded' });
 await consentManifest;
 await consentPage.locator('#nsfw-audio').check();
 await enterDefaultFight(consentPage);
 await expect.poll(() => consentIntroRequests).toBe(1);
 await consentPage.close();
});


test('real combat applies damage, CPU and player guard drain, and mute state', async ({ page }) => {
 await page.goto('/', { waitUntil: 'domcontentloaded' });
 await enterDefaultFight(page);
 // Reproduce the CPU guard decision and close the distance deliberately before the combo.
 await page.evaluate(() => { Math.random = () => 0.01; });
 await page.keyboard.press('1');
 await page.keyboard.down('d');
 await page.waitForTimeout(650);
 await page.keyboard.up('d');
 await page.keyboard.press('j');
 await expect.poll(async () => Number((await page.locator('#cpu-health-text').innerText()).split('/')[0]), { timeout: 5000, intervals: [50, 100] }).toBeLessThan(100);
 const healthAfterPunch = Number((await page.locator('#cpu-health-text').innerText()).split('/')[0]);
 await expect.poll(async () => Number.parseFloat(await page.locator('#cpu-guard').evaluate(el => (el as HTMLElement).style.width)), { timeout: 3000, intervals: [20, 50] }).toBeLessThan(100);
 await page.waitForTimeout(450);
 await page.keyboard.press('k');
 await expect.poll(async () => Number((await page.locator('#cpu-health-text').innerText()).split('/')[0]), { timeout: 5000, intervals: [50, 100] }).toBeLessThan(healthAfterPunch);

 await page.keyboard.down('s');
 await page.waitForTimeout(500);
 await page.keyboard.up('s');
 await expect.poll(async () => Number.parseFloat(await page.locator('#player-guard').evaluate(el => (el as HTMLElement).style.width))).toBeLessThan(100);

 await page.locator('#sound').click();
 await expect(page.locator('#sound')).toHaveAttribute('aria-label', 'Attiva audio');
 await page.locator('#sound').click();
 await expect(page.locator('#sound')).toHaveAttribute('aria-label', 'Disattiva audio');
});
