import type { AttackKind } from './combat';
import type { CharacterId } from './roster';
import type { SpritePose } from './characterLoader';

/** Fighters whose authored special pose already shows the hit connecting. */
export const holdsSpecialPose = (id: CharacterId): boolean => id === 'big-antonio' || id === 'pasquale';

/**
 * Such a pose (Antonio's slap, Pasquale's cut) is held back
 * during the windup and shown when the hit resolves. Presentation only.
 */
export function holdsPose(id: CharacterId, pose: SpritePose, pending: AttackKind | null): boolean {
  return holdsSpecialPose(id) && pose === 'special' && pending !== null;
}

/** Moves whose animation uses the special pose. */
export const usesSpecialPose = (kind: AttackKind): boolean => ['special', 'belly_burst', 'pan_spin', 'forced_impact'].includes(kind);

/** The victory art carries lettering (a flag, an embroidered name), which must not be read backwards. */
export const keepsArtOrientation = (id: CharacterId, pose: SpritePose | undefined): boolean => (id === 'big-antonio' || id === 'pasquale') && pose === 'victory'
  // The ramen bowl in Christian's banquet is lettered.
  || id === 'christian' && pose === 'special';
