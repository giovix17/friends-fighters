import type { AttackKind } from './combat';
import type { CharacterId } from './roster';
import type { SpritePose } from './characterLoader';

/**
 * Big Antonio's authored special pose already shows the slap connecting, so it is held back
 * during the windup and shown when the hit resolves. Presentation only.
 */
export function holdsPose(id: CharacterId, pose: SpritePose, pending: AttackKind | null): boolean {
  return id === 'big-antonio' && pose === 'special' && pending !== null;
}

/** Moves whose animation uses the special pose. */
export const usesSpecialPose = (kind: AttackKind): boolean => ['special', 'belly_burst', 'pan_spin', 'forced_impact'].includes(kind);

/** The victory art carries a lettered flag, which must not be read backwards. */
export const keepsArtOrientation = (id: CharacterId, pose: SpritePose | undefined): boolean => id === 'big-antonio' && pose === 'victory';
