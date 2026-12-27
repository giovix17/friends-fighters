/** Camera placement that keeps both fighters in frame on any screen shape. */
export interface Framing { fov: number; distance: number; x: number; y: number; lookX: number; }

const BASE_DISTANCE = 10.8;
const LOOK_HEIGHT = 1.48;
const RISE = 2.72; // camera height above the look target at the base distance
const MARGIN = 1.25; // half a fighter plus breathing room

export function frameFighters({ playerX, cpuX, aspect, baseFov }: { playerX: number; cpuX: number; aspect: number; baseFov: number }): Framing {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 0.2;
  const portrait = safeAspect < 1;
  // A taller lens on narrow screens avoids pulling the camera so far that fighters become tiny.
  const fov = portrait ? Math.max(baseFov, 52) : baseFov;
  const middle = (playerX + cpuX) / 2;
  const halfWidth = Math.abs(cpuX - playerX) / 2 + MARGIN;
  // Wide screens keep the camera nearly centred; narrow ones must follow the fight.
  const follow = portrait ? 1 : safeAspect < 1.5 ? 0.6 : 0.18;
  const lookX = middle * (portrait ? 1 : follow * 0.67);
  // The screen centres on the look target, not on the camera position.
  const offCentre = Math.abs(middle - lookX);
  const needed = (halfWidth + offCentre) / (Math.tan((fov * Math.PI) / 360) * safeAspect);
  const distance = Math.max(BASE_DISTANCE, Math.min(30, needed * 1.04));
  return { fov, distance, x: middle * follow, y: LOOK_HEIGHT + RISE * (distance / BASE_DISTANCE), lookX };
}
