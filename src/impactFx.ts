/**
 * How much the screen may light up when a blow lands: one short burst and a few streaks, so the two
 * fighters stay readable. Plain data; main.ts draws it.
 */
import type { AttackKind } from './combat';

const HEAVY_BURSTS: AttackKind[] = ['special', 'belly_burst', 'forced_impact', 'pan_spin', 'campanian_punch'];

export interface ImpactStyle { color: string; size: number; streaks: number; life: number; }

export function impactStyle(kind: AttackKind): ImpactStyle {
  const heavy = HEAVY_BURSTS.includes(kind);
  const color = kind === 'kick' ? '#bfe6ff' : heavy ? '#ffb257' : '#ffe2a3';
  return heavy ? { color, size: 1.15, streaks: 7, life: 0.24 } : { color, size: 0.72, streaks: 5, life: 0.16 };
}

export type SignatureKind = 'chef' | 'belly' | 'pan' | 'ice' | 'slap';
export const SIGNATURE_SECONDS: Record<SignatureKind, number> = { chef: 0.45, belly: 0.45, pan: 0.35, ice: 0.4, slap: 0.3 };
