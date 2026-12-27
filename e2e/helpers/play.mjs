/**
 * For one-off visual checks: serves the build, opens the game and starts a match.
 *   import { game } from '../e2e/helpers/play.mjs';
 *   const g = await game({ phone: true }); await g.start({ player: 'pasquale', stage: 'dop' });
 *   await g.page.screenshot({ path: 'test-results/shot.png' }); await g.close();
 * Run `npm run build` first; keep the script and the images in test-results/.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';

export async function game({ phone = false, viewport, query = '', port = 4199 } = {}) {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']);
  await new Promise((done) => server.stdout.once('data', done));
  const local = process.env.PLAYWRIGHT_CHROMIUM ?? '/opt/pw-browsers/chromium';
  const browser = await chromium.launch({ executablePath: existsSync(local) ? local : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'] });
  const context = await browser.newContext({ viewport: viewport ?? (phone ? { width: 390, height: 750 } : { width: 1280, height: 800 }), hasTouch: phone, isMobile: phone });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/${query}`);
  await page.locator('[data-action="play"]').waitFor();
  const click = (selector) => page.locator(selector).evaluate((element) => element.click());

  return {
    page, errors, click,
    /** mode: 'mode' (vs CPU), 'mode-versus' or 'mode-ladder' (which picks rival and stage itself). */
    async start({ mode = 'mode', player = 'giovanni', cpu = 'big-antonio', stage = 'la-cucina' } = {}) {
      await click('[data-action="play"]');
      await click(`[data-action="${mode}"]`);
      await click(`[data-choice="${player}"]`);
      if (mode !== 'mode-ladder') {
        await click('#arcade-flow [data-slot="cpu"]');
        await click(`[data-choice="${cpu}"]`);
      }
      await click('[data-action="fighters-next"]');
      if (mode !== 'mode-ladder') await click(`[data-choice="${stage}"]`);
      await click('[data-action="skip"]').catch(() => {});
      await page.locator('#arcade-flow').waitFor({ state: 'hidden' });
    },
    async close() { await browser.close(); server.kill(); },
  };
}
