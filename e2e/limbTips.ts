import type { CharacterId } from '../src/roster';

/** Canvas column of the tip of the striking limb or tool in each attack drawing: trails, sparks and dust are not the blow. */
export const LIMB_TIP: Record<CharacterId, Partial<Record<string, number>>> = {
  giovanni: { punch: 365, kick: 371, special: 353 },
  'albi-sani': { punch: 462, kick: 440, special: 454 },
  'big-antonio': { punch: 498, kick: 506, special: 490 },
  pasquale: { punch: 447, kick: 467, special: 399 },
  christian: { punch: 486, kick: 449, special: 497 },
  enzo: { punch: 447, kick: 435, special: 420, drill: 475 },
};
