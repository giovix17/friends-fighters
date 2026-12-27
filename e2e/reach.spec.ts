import { expect, test } from '@playwright/test';
import { ATTACKS, type AttackKind } from '../src/combat';
import { getSpriteAssetCandidates, GIOVANNI_ATLAS_INDEX, type SpritePose } from '../src/characterLoader';
import { attackWeight, createMotion, startAttack, stepMotion } from '../src/fighterMotion';
import { ROSTER, type CharacterId } from '../src/roster';
import { usesSpecialPose } from '../src/signatureMoves';
import { spriteFrame } from '../src/spriteFrame';
import { LIMB_TIP } from './limbTips';

const IDS = Object.keys(ROSTER) as CharacterId[];
// Thrown, area and charging moves have no limb to measure.
const EXCLUDED: AttackKind[] = ['pizza_bomb', 'spaghetti_whip', 'bald_ray', 'polish', 'bowling'];
const poseOf = (k: AttackKind): SpritePose => (k === 'drill_jab' || k === 'drill_bore' ? 'drill' : k === 'jackhammer' ? 'special' : k === 'headbutt' ? 'idle' : usesSpecialPose(k) ? 'special' : k === 'kick' || k === 'grandpa_push' ? 'kick' : 'punch');
const movesOf = (id: CharacterId) => {
  const r = ROSTER[id];
  return ['punch', 'kick', ...r.signature, 'special', ...(r.down ? [...r.down.signature, r.down.super] : [])].filter((k) => k !== 'eat' && !EXCLUDED.includes(k as AttackKind)) as AttackKind[];
};
/** How the game holds the drawing at the instant the blow opens. */
function strikePose(damage: number, kind: AttackKind) {
  const motion = createMotion();
  startAttack(motion, { startup: 0.3, active: 0.2, recovery: 0.3 }, attackWeight(damage));
  const still = { speed: 0, airborne: false, guarding: false, defeated: false, victorious: false };
  let pose = stepMotion(motion, 0, still);
  for (let i = 0; i < 4; i++) pose = stepMotion(motion, 0.0875, still);
  const nod = kind === 'headbutt' ? 0.34 : 0; // the head moves tip the drawing and step in
  return { x: pose.x + (nod ? 0.3 : 0), lean: pose.lean + nod, sx: pose.scaleX, sy: pose.scaleY };
}

test('every blow connects where its drawing touches, within a quarter of a unit', async ({ page }) => {
  await page.goto('/');
  const drawing = (id: CharacterId, pose: SpritePose) => (id === 'giovanni'
    ? { url: '/assets/sprites/giovanni/atlas.webp', cell: GIOVANNI_ATLAS_INDEX[pose as keyof typeof GIOVANNI_ATLAS_INDEX] as number | null }
    : { url: getSpriteAssetCandidates(id, pose, 'classico')[0], cell: null });
  const bodies = IDS.map((id) => ({ key: id, ...drawing(id, 'idle'), frame: spriteFrame(id, 'idle', 1), clip: null as number | null, x: 0, lean: 0, sx: 1, sy: 1 }));
  const blows = IDS.flatMap((id) => movesOf(id).map((kind) => {
    const damage = (ROSTER[id].attacks?.[kind as 'punch'] ?? ATTACKS[kind]).damage;
    const pose = poseOf(kind);
    return { key: `${id} ${kind}`, id, kind, ...drawing(id, pose), frame: spriteFrame(id, pose, 1), clip: kind === 'headbutt' ? null : LIMB_TIP[id][pose]!, ...strikePose(damage, kind) };
  }));
  // Per height band, how far in front of the fighter's centre each drawing reaches.
  const profiles = await page.evaluate(async (list) => {
    const bitmaps = new Map<string, ImageBitmap>();
    const out: Record<string, Record<number, number>> = {};
    for (const item of list) {
      if (!bitmaps.has(item.url)) bitmaps.set(item.url, await createImageBitmap(await (await fetch(item.url)).blob()));
      const bitmap = bitmaps.get(item.url)!;
      const width = item.cell === null ? bitmap.width : bitmap.width / 4;
      const height = item.cell === null ? bitmap.height : bitmap.height / 2;
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, item.cell === null ? 0 : (item.cell % 4) * width, item.cell === null ? 0 : Math.floor(item.cell / 4) * height, width, height, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const world = item.frame.height;
      const profile: Record<number, number> = {};
      for (let py = 0; py < height; py++) {
        let right = -1;
        for (let px = Math.min(width, item.clip ?? width) - 1; px >= 0; px--) if (pixels[(py * width + px) * 4 + 3] > 96) { right = px; break; }
        if (right < 0) continue;
        const y = ((height - py - 0.5) / height - item.frame.foot) * world * item.sy;
        const x = ((right + 0.5) / width - 0.5) * (world * width / height) * item.sx;
        const X = x * Math.cos(item.lean) + y * Math.sin(item.lean) + item.x;
        const Y = y * Math.cos(item.lean) - x * Math.sin(item.lean);
        if (Y < 0.25) continue; // ground dust and painted shadows are not a blow
        const band = Math.floor(Y / 0.05);
        profile[band] = Math.max(profile[band] ?? -9, X);
      }
      out[item.key] = profile;
    }
    return out;
  }, [...bodies, ...blows]);
  const off: string[] = [];
  let worst = 0, count = 0;
  for (const blow of blows) for (const defender of IDS) {
    const front = profiles[blow.key], body = profiles[defender];
    const touch = Math.max(...Object.keys(front).filter((band) => band in body).map((band) => front[+band] + body[+band]));
    const roster = ROSTER[blow.id] as { reach?: Partial<Record<AttackKind, number>> };
    const logical = roster.reach?.[blow.kind] !== undefined
      ? roster.reach[blow.kind]! + (ROSTER[defender] as { body?: number }).body!
      : (ROSTER[blow.id].attacks?.[blow.kind as 'punch'] ?? ATTACKS[blow.kind]).range + 0.48;
    count++;
    worst = Math.max(worst, Math.abs(touch - logical));
    if (Math.abs(touch - logical) > 0.25) off.push(`${blow.key} on ${defender}: drawn ${touch.toFixed(2)}, rules ${logical.toFixed(2)}`);
  }
  console.log(`reach: ${count} combinations, ${off.length} off by more than 0.25, worst ${worst.toFixed(2)}`);
  expect(off).toEqual([]);
});
