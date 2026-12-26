import type { CharacterId } from './roster';

/** Direction encoded in the authored artwork before the fighter root applies combat facing. */
export function getArtworkFacingMultiplier(id: CharacterId): 1 | -1 {
  return id === 'albi-sani' ? -1 : 1;
}

/** Shared world-facing convention: +1 faces right, -1 faces left. */
export function getRootFacingScale(facing: number): 1 | -1 {
  return facing >= 0 ? 1 : -1;
}

/** Combines world direction with the authored orientation of each character's sprite. */
export function getCharacterFacingScale(id: CharacterId, facing: number): 1 | -1 {
  void id; // Artwork-specific counter-flips are already applied on the sprite child in characterLoader.
  return getRootFacingScale(facing);
}
