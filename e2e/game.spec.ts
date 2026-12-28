import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { COMBAT_AUDIO_ENABLED } from '../src/audioConfig';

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
 await expect(page.locator('.vs-duel')).toContainText('ALBISANI');
 await page.locator('[data-action="skip"]').evaluate(button => (button as HTMLButtonElement).click());
 await expect(page.locator('#arcade-flow')).toBeHidden();
 await expect(page.locator('#game-canvas canvas')).toBeVisible();
 await expect(page.locator('#round-timer')).toHaveText('60');
 await expect(page.locator('#player-health-text')).toHaveText('250 / 250');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage','piazza-delle-ancore');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage-background','/assets/stages/piazza-delle-ancore/piazza-delle-ancore-bg.webp');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage-texture-applied','true');
 // The stage loader resolves after the WebP decode and texture assignment; wait for two
 // animation frames so the renderer has presented the updated backdrop before capture.
 await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-player-fighter','albi-sani');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-cpu-fighter','giovanni');
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-albi-sprite-orientation','uv-repeat-y-negative');
 // 1.75 m, shoes to top of the head, on a 512 px canvas.
 await expect(page.locator('#game-canvas')).toHaveAttribute('data-albi-sprite-scale-y',/^3\.107/);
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
 await expect(page.locator('.player-status .fighter-name')).toContainText('ALBISANI');
 await expect(page.locator('.cpu-status .fighter-name')).toContainText('GIOVANNI');
 await expect(page.locator('.player-status .fighter-name')).toContainText('ALBISANI');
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


test('card portrait falls back when its image request fails', async ({ page }) => {
 await page.route('**/assets/sprites/albi-sani/idle.webp', route => route.abort());
 await page.goto('/');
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
 await consentPage.locator('.arcade-options summary').click();
 await consentPage.locator('#nsfw-audio').check();
 await enterDefaultFight(consentPage);
 // While fight audio is switched off no voice may be requested, even with consent.
 if (COMBAT_AUDIO_ENABLED) await expect.poll(() => consentIntroRequests).toBe(1);
 else { await consentPage.waitForTimeout(500); expect(consentIntroRequests).toBe(0); }
 await consentPage.close();
});

for (const [stage, name] of [['dop', 'DOP'], ['prenditempo', 'PRENDITEMPO']] as const) {
 test(`plays in the ${name} arena with the previewed backdrop`, async ({ page }) => {
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button',{name:/GIOCA/}).click();
  await page.getByRole('button',{name:/ARCADE/}).click();
  await page.getByRole('button',{name:/CONFERMA COMBATTENTI/}).click();
  await expect(page.locator(`[data-choice="${stage}"] img`)).toHaveAttribute('src',`/assets/stages/${stage}/${stage}-bg.webp`);
  await page.locator(`[data-choice="${stage}"]`).click();
  await expect(page.locator('.vs-stage')).toContainText(name);
  await page.locator('[data-action="skip"]').evaluate(button => (button as HTMLButtonElement).click());
  await expect(page.locator('#arcade-flow')).toBeHidden();
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage',stage);
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-active-stage-backdrop',`/assets/stages/${stage}/${stage}-bg.webp`);
  expect(errors).toEqual([]);
 });
}

test('a slow first load does not move the player’s pick to the CPU', async ({ page }) => {
  // The boot sequence is still loading the CPU fighter while the player is already choosing.
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/assets/sprites/big-antonio/*.webp', async (route) => { await held; await route.continue(); });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-action="play"]').click();
  await page.locator('[data-action="mode"]').click();
  release();
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-cpu-fighter', 'big-antonio');
  await page.locator('[data-choice="pasquale"]').click();
  await expect(page.locator('[data-choice="pasquale"] .role-badge')).toHaveText('P1');
});

test('Giovanni takes every pose, running included, from his atlas', async ({ page }) => {
  // A request for a loose pose file means the loader fell through to the placeholder drawing.
  const loose: string[] = [];
  page.on('request', (request) => { if (/sprites\/giovanni\/(chef\/)?run\.(svg|png)/.test(request.url())) loose.push(request.url()); });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-player-fighter', 'giovanni');
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-cpu-fighter', 'big-antonio');
  expect(loose).toEqual([]);
});

// The end of a round must leave the winner in view: result and button live outside the arena.
for (const [screen, viewport, touch] of [
  ['phone upright', { width: 390, height: 750 }, true],
  ['phone sideways', { width: 844, height: 390 }, true],
  ['desktop', { width: 1280, height: 800 }, false],
] as const) {
  test.describe(`round end · ${screen}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });
    test('keeps the arena clear and speaks to the device', async ({ page }) => {
      test.setTimeout(150_000);
      await page.goto('/');
      const click = (selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
      for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(selector);
      await click('[data-action="skip"]').catch(() => {});
      await expect(page.locator('#arcade-flow')).toBeHidden();
      await page.keyboard.press('3'); // the hard CPU ends an idle round quickly
      const button = page.locator('#next-round');
      await expect(button).toBeVisible({ timeout: 90_000 });
      await page.waitForTimeout(600);

      const arena = (await page.locator('.arena-frame').boundingBox())!;
      for (const selector of ['#next-round', '#round-bar']) {
        const box = (await page.locator(selector).boundingBox())!;
        expect(box.y, `${selector} below the arena`).toBeGreaterThanOrEqual(arena.y + arena.height - 1);
        expect(box.y + box.height, `${selector} on screen`).toBeLessThanOrEqual(viewport.height);
      }
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      await expect(page.locator('#round-message')).not.toHaveClass(/visible/);
      await expect(page.locator('#fx-layer .bubble')).toHaveCount(0);
      await expect(page.locator('#round-result')).toHaveText(/VINCE|PERFETTO|PAREGGIO/);
      await expect(page.locator('#round-hint')).toHaveText(touch ? /^Tocca/ : /Invio/);
      if (touch) await expect(page.locator('.stick')).toBeHidden();

      await button.click();
      await expect(page.locator('#round-bar')).toBeHidden();
      if (touch) await expect(page.locator('.stick')).toBeVisible();
      await expect(page.locator('#round-number')).toHaveText('02');
    });
  });
}

test('Christian can be picked and fights with all of his own drawings', async ({ page }) => {
  const errors: string[] = [];
  const missing: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (/sprites\/christian\//.test(response.url()) && !response.headers()['content-type']?.includes('image/') && !response.url().endsWith('.json')) missing.push(response.url());
  });
  await page.goto('/');
  const click = (selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
  for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-choice="christian"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(selector);
  await click('[data-action="skip"]').catch(() => {});
  await expect(page.locator('#arcade-flow')).toBeHidden();
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-player-fighter', 'christian');
  await expect(page.locator('.player-status .fighter-name')).toContainText('CHRISTIAN');
  await expect(page.locator('#move-o')).toHaveText('Mangiata');
  await page.keyboard.press('o');
  await expect(page.locator('#fx-layer .cutin')).toBeVisible();
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('Enzo can be picked and holding down swaps in his bald head moves', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const click = (selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
  for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-choice="enzo"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(selector);
  await click('[data-action="skip"]').catch(() => {});
  await expect(page.locator('#arcade-flow')).toBeHidden();
  await expect(page.locator('#game-canvas')).toHaveAttribute('data-player-fighter', 'enzo');
  await expect(page.locator('#move-u')).toHaveText('Trapano a Mano');
  await page.keyboard.down('s');
  await expect(page.locator('#move-u')).toHaveText('Raggio della Pelata');
  await expect(page.locator('#move-l')).toHaveText('Lucidatura Industriale');
  await page.keyboard.up('s');
  await expect(page.locator('#move-u')).toHaveText('Trapano a Mano');
  expect(errors).toEqual([]);
});

// Full bars are the case that matters: the number sits over the coloured part.
for (const [screen, viewport] of [['phone', { width: 390, height: 750 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`health numbers are readable on top of full bars · ${screen}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const click = (selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
    for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]', '[data-choice="dop"]']) await click(selector);
    await click('[data-action="skip"]').catch(() => {});
    await expect(page.locator('#arcade-flow')).toBeHidden();
    const covered = await page.evaluate(() => {
      const hud = document.querySelector<HTMLElement>('.hud')!;
      // The HUD ignores the pointer; let it be hit so the topmost element can be asked for.
      for (const node of [hud, ...hud.querySelectorAll<HTMLElement>('*')]) node.style.pointerEvents = 'auto';
      return ['#player-health-text', '#cpu-health-text'].flatMap((id) => {
        const text = document.querySelector(id)!;
        const box = text.getBoundingClientRect();
        return [0.1, 0.5, 0.9]
          .map((at) => document.elementFromPoint(box.x + box.width * at, box.y + box.height / 2))
          .filter((top) => top !== text)
          .map((top) => `${id} under ${top?.id || top?.className}`);
      });
    });
    expect(covered).toEqual([]);
  });
}

for (const [screen, viewport] of [['phone', { width: 390, height: 750 }], ['small phone', { width: 360, height: 640 }], ['landscape', { width: 844, height: 390 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`arena cards are whole and do not overlap · ${screen}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const click = (selector: string) => page.locator(selector).evaluate((element) => (element as HTMLButtonElement).click());
    for (const selector of ['[data-action="play"]', '[data-action="mode"]', '[data-action="fighters-next"]']) await click(selector);
    await expect(page.locator('.stage-grid .arcade-choice')).toHaveCount(4);
    const problems = await page.locator('.stage-grid').evaluate((grid) => {
      const panel = grid.closest('.arcade-panel')!.getBoundingClientRect();
      const boxes = [...grid.querySelectorAll('.arcade-choice')].map((card) => card.getBoundingClientRect());
      const found: string[] = [];
      boxes.forEach((a, i) => {
        if (a.left < panel.left - 1 || a.right > panel.right + 1) found.push(`card ${i} outside the panel: ${Math.round(a.left)}-${Math.round(a.right)}`);
        boxes.slice(i + 1).forEach((b, j) => {
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) found.push(`card ${i} over card ${i + j + 1}`);
        });
      });
      return found;
    });
    expect(problems).toEqual([]);
  });
}
