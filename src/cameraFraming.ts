import type { CharacterId } from './roster';

/** Camera placement that keeps both fighters in frame on any screen shape. */
export interface Framing { fov: number; distance: number; x: number; y: number; lookX: number; }

const BASE_DISTANCE = 10.8;
const LOOK_HEIGHT = 1.48;
const RISE = 2.72; // camera height above the look target at the base distance
const MARGIN = 1.25; // half a fighter plus breathing room

// These knockdown drawings reach about 1.6 units to each side, far wider than the fighter standing.
const WIDE_KNOCKDOWN: readonly CharacterId[] = ['big-antonio', 'pasquale'];
/** Room to keep on each side of a knocked out fighter; undefined keeps the standing margin. */
export const lyingMargin = (id: CharacterId): number | undefined => (WIDE_KNOCKDOWN.includes(id) ? 1.85 : id === 'christian' || id === 'albi-sani' ? 1.6 : undefined);

export function frameFighters({ playerX, cpuX, aspect, baseFov, playerMargin, cpuMargin, zoom = 0 }: { playerX: number; cpuX: number; aspect: number; baseFov: number; playerMargin?: number; cpuMargin?: number; zoom?: number }): Framing {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 0.2;
  const portrait = safeAspect < 1;
  // A taller lens on narrow screens avoids pulling the camera so far that fighters become tiny.
  const fov = (portrait ? Math.max(baseFov, 52) : baseFov) - zoom;
  const left = Math.min(playerX - (playerMargin ?? MARGIN), cpuX - (cpuMargin ?? MARGIN));
  const right = Math.max(playerX + (playerMargin ?? MARGIN), cpuX + (cpuMargin ?? MARGIN));
  const middle = (left + right) / 2;
  const halfWidth = (right - left) / 2;
  // Wide screens keep the camera nearly centred; narrow ones must follow the fight.
  const follow = portrait ? 1 : safeAspect < 1.5 ? 0.6 : 0.18;
  const lookX = middle * (portrait ? 1 : follow * 0.67);
  // The screen centres on the look target, not on the camera position.
  const offCentre = Math.abs(middle - lookX);
  const needed = (halfWidth + offCentre) / (Math.tan((fov * Math.PI) / 360) * safeAspect);
  const distance = Math.max(BASE_DISTANCE, Math.min(30, needed * 1.04));
  return { fov, distance, x: middle * follow, y: LOOK_HEIGHT + RISE * (distance / BASE_DISTANCE), lookX };
}

/**
 * Depth of each fighter. The combat ignores depth, so both stand on one line: the same size and the same floor.
 * The hair's breadth keeps the player drawn in front when they overlap.
 */
export const fighterDepth = (slot: 0 | 1): number => (slot === 0 ? 0.151 : 0.15);
