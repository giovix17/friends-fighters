/**
 * How big a fighter's drawing is in the world and where it meets the floor. Presentation only:
 * reach and collisions live in the combat rules. No DOM and no Three.js.
 */
import { ROSTER, type CharacterId } from './roster';
import type { SpritePose } from './characterLoader';

export interface SpriteFrame {
  /** Size of the whole canvas in world units. */
  width: number;
  height: number;
  /** Fraction of the canvas below the feet: the sprite is anchored there. */
  foot: number;
}

/** World units for one metre: Enzo and Christian, 1.70 m, stand 2.7 units. */
export const METRE = 2.7 / 1.7;

/** Canvas height of each fighter's drawings, and the empty rows under the feet in each pose (pixels). */
const CANVAS: Record<CharacterId, number> = { giovanni: 512, 'big-antonio': 397, 'albi-sani': 512, pasquale: 374, christian: 305, enzo: 352 };
type Gaps = { usual: number } & Partial<Record<SpritePose, number>>;
const GAPS: Record<CharacterId, Gaps> = {
  giovanni: { usual: 16, punch: 17, kick: 17, victory: 12 },
  'big-antonio': { usual: 3, kick: 4, special: 4 },
  // His painted shadow sits above the soles; lying down he floats in the middle of the canvas.
  'albi-sani': { usual: 25, walk: 27, run: 30, kick: 26, special: 30, hit: 30, victory: 29, knockdown: 159 },
  pasquale: { usual: 3, walk: 4, run: 4, punch: 2, special: 2, knockdown: 2, victory: 2 },
  christian: { usual: 1, walk: 0, knockdown: 0 },
  enzo: { usual: 1, idle: 0, run: 0, special: 0 },
};

/** A standing figure of `metres`, given how many of the canvas's pixels the drawing occupies. */
const tall = (metres: number, figure: number, canvas: number) => metres * METRE * canvas / figure;
/** World height of the whole canvas. */
const HEIGHT: Record<CharacterId, number> = {
  giovanni: tall(1.75, 452, CANVAS.giovanni),
  'albi-sani': tall(1.75, 458, CANVAS['albi-sani']),
  'big-antonio': 2.8 * 397 / 350,
  pasquale: 3.12,
  christian: 2.7 * 305 / 300,
  enzo: 2.7 * 352 / 342,
};

/** `aspect` is the loaded drawing's own width over height, so proportions are never changed. */
export function spriteFrame(id: CharacterId, pose: SpritePose, aspect: number): SpriteFrame {
  const height = HEIGHT[id];
  return { width: height * aspect, height, foot: (GAPS[id][pose] ?? GAPS[id].usual) / CANVAS[id] };
}

/**
 * The soft patch on the floor under a fighter: as wide as the body, smaller and fainter in the air.
 * Albi-Sani's drawings carry a painted shadow, so the floor adds none until he jumps away from it.
 */
export function floorShadow(id: CharacterId, { height, lying }: { height: number; lying: boolean }): { radius: number; opacity: number } {
  const radius = ROSTER[id].body * 0.72 * (lying ? 1.5 : 1) * (1 - Math.min(height * 0.2, 0.42));
  const painted = id === 'albi-sani' && height < 0.05;
  return { radius, opacity: painted ? 0 : 0.62 - Math.min(height * 0.15, 0.32) };
}
