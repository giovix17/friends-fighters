import { ATTACKS, type AttackKind, type AttackProfile } from './combat';

export type CharacterId = 'giovanni' | 'big-antonio' | 'albi-sani' | 'pasquale' | 'christian' | 'enzo';
export interface FighterDefinition {
  id: CharacterId;
  name: string;
  subtitle: string;
  available: boolean;
  bio: string;
  quote: string;
  moves: readonly string[];
  /** The attacks behind the first three names in `moves`. */
  signature: readonly [AttackKind, AttackKind, AttackKind | 'eat'];
  /** A second set of moves and a second super, used while holding down. */
  down?: {
    signature: readonly [AttackKind, AttackKind, AttackKind];
    moves: readonly [string, string, string];
    super: AttackKind;
    superName: string;
  };
  /** Damage multiplier used to keep the fighter in line with the others. */
  power: number;
  /** How far in front of the centre the standing drawing can be touched. */
  body: number;
  /**
   * How far each blow's limb or tool reaches from the centre, lunge included, measured on its drawing
   * (`e2e/reach.spec.ts` checks it). Thrown, area and charging moves are not listed.
   */
  reach: Partial<Record<AttackKind, number>>;
  /** Name announced when the super connects. */
  superName?: string;
  stats: Readonly<{ power: number; speed: number; range: number }>;
  attacks: Readonly<Partial<Record<AttackKind, AttackProfile>>>;
  spritePath: string;
  atlasPath?: string;
  costumes: readonly string[];
}

export const ROSTER: Readonly<Record<CharacterId, FighterDefinition>> = {
  giovanni: {
    id: 'giovanni', name: 'Giovanni', subtitle: 'Il Cuoco', available: true,
    bio: 'Agile e tecnico · Ju-Jitsu, prese e combo ravvicinate',
    quote: '«Fidati, so quello che faccio!»',
    moves: ['Presa dello Chef', 'Padella Rotante', 'Impattamento Forzato', 'Ragù Esplosivo'],
    signature: ['chef_grab', 'pan_spin', 'forced_impact'],
    stats: { power: 7, speed: 9, range: 6 },
    attacks: {
      punch: { damage: 7, range: 1.42, height: 0.82, startup: 0.07, active: 0.12, recovery: 0.2, knockback: 0.9 },
      kick: { damage: 11, range: 1.78, height: 0.62, startup: 0.12, active: 0.15, recovery: 0.32, knockback: 1.55 },
      special: { damage: 23, range: 2.25, height: 1.12, startup: 0.2, active: 0.2, recovery: 1.25, knockback: 3.2 },
      chef_grab: { damage: 17, range: 1.35, height: 1.0, startup: 0.22, active: 0.18, recovery: 0.72, knockback: 1.7 },
      pan_spin: { damage: 20, range: 2.15, height: 1.25, startup: 0.30, active: 0.24, recovery: 0.92, knockback: 2.8 },
      forced_impact: { damage: 23, range: 1.7, height: 1.0, startup: 0.42, active: 0.16, recovery: 1.12, knockback: 3.8 }
    },
    power: 1.07,
    body: 1,
    reach: { punch: 1.08, kick: 1.56, chef_grab: 1.48, pan_spin: 1.79, forced_impact: 1.79, special: 1.79 },
    spritePath: '/assets/sprites/giovanni', atlasPath: '/assets/sprites/giovanni/atlas.webp',
    costumes: ['chef', 'classico', 'casual', 'vacanza']
  },
  'big-antonio': {
    id: 'big-antonio', name: 'Big Antonio', subtitle: 'Il Mattatore', available: true,
    bio: 'Corporatura robusta · Colpi pesanti, pressione e controllo dello spazio',
    quote: '«E mo’ te sistemo io...»',
    moves: ['Pancia d’Urto', 'Pugno Campano', 'Spinta del Nonno', 'O’ Schiaffo Napoletano'],
    signature: ['belly_burst', 'campanian_punch', 'grandpa_push'],
    superName: 'O’ Schiaffo Napoletano',
    stats: { power: 10, speed: 5, range: 9 },
    attacks: {
      punch: { damage: 11, range: 1.6, height: 0.86, startup: 0.11, active: 0.14, recovery: 0.31, knockback: 1.55 },
      kick: { damage: 16, range: 2.0, height: 0.64, startup: 0.18, active: 0.16, recovery: 0.48, knockback: 2.45 },
      special: { damage: 29, range: 2.45, height: 1.3, startup: 0.36, active: 0.24, recovery: 1.62, knockback: 4.8 },
      belly_burst: { damage: 27, range: 2.35, height: 1.3, startup: 0.38, active: 0.22, recovery: 1.45, knockback: 4.6 },
      campanian_punch: { damage: 15, range: 1.75, height: 0.85, startup: 0.12, active: 0.14, recovery: 0.48, knockback: 1.8 },
      grandpa_push: { damage: 18, range: 1.55, height: 1.2, startup: 0.28, active: 0.2, recovery: 0.78, knockback: 3.1 }
    },
    power: 0.98,
    body: 1.38,
    reach: { punch: 2.33, kick: 2.39, belly_burst: 2.62, campanian_punch: 2.33, grandpa_push: 2.39, special: 2.62 },
    spritePath: '/assets/sprites/big-antonio',
    costumes: ['classico', 'chef', 'vacanza', 'casual']
  },
  'albi-sani': {
    id: 'albi-sani', name: 'Albisani', subtitle: 'Il Fantasma di Ghiaccio', available: true,
    bio: 'Combattente rapidissimo · Scatti, calci lunghi e pressione aerea',
    quote: '«Non mi hai nemmeno visto arrivare.»',
    moves: ['White Flash', 'Air Force Kick', 'Ice Breaker', 'Albino Rush'],
    signature: ['chef_grab', 'pan_spin', 'forced_impact'],
    superName: 'Albino Rush',
    stats: { power: 8, speed: 10, range: 8 },
    attacks: {
      punch: { damage: 8, range: 1.58, height: 0.86, startup: 0.045, active: 0.1, recovery: 0.18, knockback: 1.0 },
      kick: { damage: 14, range: 2.3, height: 0.72, startup: 0.085, active: 0.18, recovery: 0.29, knockback: 2.15 },
      special: { damage: 26, range: 2.9, height: 1.3, startup: 0.17, active: 0.22, recovery: 1.35, knockback: 4.0 },
      grandpa_push: { damage: 19, range: 2.05, height: 1.0, startup: 0.16, active: 0.18, recovery: 0.62, knockback: 3.0 }
    },
    power: 0.79,
    body: 0.97,
    reach: { punch: 1.29, kick: 1.55, chef_grab: 1.62, pan_spin: 1.99, forced_impact: 1.99, special: 1.99 },
    spritePath: '/assets/sprites/albi-sani', costumes: ['classico']
  }
  ,
  // Same frame data as Giovanni: a new face, not a new balance. The chef moves are shared.
  pasquale: {
    id: 'pasquale', name: 'Pasquale', subtitle: 'Pasquale Angrisani', available: true,
    bio: 'Cuoco di precisione · Lama veloce e colpi puliti',
    quote: '«Un taglio netto e passa la paura.»',
    moves: ['Presa dello Chef', 'Padella Rotante', 'Impattamento Forzato', 'Taglio d’Autore'],
    signature: ['chef_grab', 'pan_spin', 'forced_impact'],
    superName: 'Taglio d’Autore',
    stats: { power: 7, speed: 9, range: 6 },
    attacks: {
      punch: { damage: 7, range: 1.42, height: 0.82, startup: 0.07, active: 0.12, recovery: 0.2, knockback: 0.9 },
      kick: { damage: 11, range: 1.78, height: 0.62, startup: 0.12, active: 0.15, recovery: 0.32, knockback: 1.55 },
      special: { damage: 23, range: 2.25, height: 1.12, startup: 0.2, active: 0.2, recovery: 1.25, knockback: 3.2 }
    },
    power: 1.06,
    body: 1.15,
    reach: { punch: 1.84, kick: 2.26, chef_grab: 2.1, pan_spin: 2, forced_impact: 2, special: 2 },
    spritePath: '/assets/sprites/pasquale', costumes: ['classico']
  },
  // Heavy and comic: slower than Giovanni up close, the only one with a throw, and he recharges by eating.
  christian: {
    id: 'christian', name: 'Christian', subtitle: 'La Forchetta Suprema', available: true,
    bio: 'Buona forchetta, anime e manga · Pizza a distanza, spaghetti a frusta, e ogni tanto si mangia',
    quote: '«È ora di mangiare!»',
    moves: ['Pizza Bomb', 'Spaghetti Frusta', 'Mangiata', 'Banquetto Supremo'],
    signature: ['pizza_bomb', 'spaghetti_whip', 'eat'],
    superName: 'Banquetto Supremo',
    stats: { power: 9, speed: 6, range: 8 },
    attacks: {
      punch: { damage: 10, range: 1.55, height: 0.84, startup: 0.085, active: 0.13, recovery: 0.24, knockback: 1.3 },
      kick: { damage: 14, range: 1.95, height: 0.62, startup: 0.14, active: 0.16, recovery: 0.4, knockback: 2.1 },
      special: { damage: 27, range: 2.4, height: 1.3, startup: 0.45, active: 0.22, recovery: 1.6, knockback: 4.4 }
    },
    power: 1.04,
    body: 1.32,
    reach: { punch: 2.04, kick: 1.97, special: 2.57 },
    spritePath: '/assets/sprites/christian', costumes: ['classico']
  },
  // Slim, quick and technical: short recoveries up close, plus a bald head with its own repertoire.
  enzo: {
    id: 'enzo', name: 'Enzo', subtitle: 'Enzo Bucca · Il Muratore', available: true,
    bio: 'Muratore svelto e preciso · Trapano e martello pneumatico; tenendo giù, la pelata diventa un’arma',
    quote: '«Si lavora!»',
    moves: ['Trapano a Mano', 'Perforazione', 'Martello Pneumatico', 'Cantiere Totale'],
    signature: ['drill_jab', 'drill_bore', 'jackhammer'],
    superName: 'Cantiere Totale',
    down: { signature: ['bald_ray', 'headbutt', 'bowling'], moves: ['Raggio della Pelata', 'Testata a Lucido', 'Palla da Bowling'], super: 'polish', superName: 'Lucidatura Industriale' },
    stats: { power: 7, speed: 9, range: 7 },
    attacks: {
      punch: { damage: 9, range: 1.52, height: 0.82, startup: 0.065, active: 0.11, recovery: 0.2, knockback: 1.0 },
      kick: { damage: 12, range: 1.9, height: 0.62, startup: 0.11, active: 0.15, recovery: 0.32, knockback: 1.6 },
      special: { damage: 27, range: 2.5, height: 1.25, startup: 0.36, active: 0.22, recovery: 1.55, knockback: 4.6 }
    },
    power: 1.05,
    body: 1.08,
    reach: { punch: 1.63, kick: 1.77, drill_jab: 2.09, drill_bore: 2.4, jackhammer: 1.33, special: 1.76, headbutt: 1.87 },
    spritePath: '/assets/sprites/enzo', costumes: ['classico']
  }
};

export function getFighter(id: CharacterId): FighterDefinition {
  const item = ROSTER[id];
  if (!item) throw new Error('Unknown fighter: ' + id);
  return item;
}

/** Still image used by the selection cards and the versus screen. */
export function getPortraitPath(id: CharacterId): string {
  return `/assets/sprites/${id}/${id === 'giovanni' ? 'idle-portrait' : 'idle'}.webp`;
}

/** Head crop used by the in-fight HUD. */
export function getHeadPath(id: CharacterId): string {
  return `/assets/sprites/${id}/portrait-head.webp`;
}

/** Every blow of the move tables is softened by this much, so that rounds last. */
export const DAMAGE_SCALE = 0.8;

/** What the fight engine needs to know about one fighter. */
export function combatSetup(id: CharacterId) {
  const fighter = ROSTER[id];
  const attacks: Partial<Record<AttackKind, AttackProfile>> = { ...fighter.attacks };
  for (const [kind, range] of Object.entries(fighter.reach) as [AttackKind, number][]) {
    attacks[kind] = { ...(fighter.attacks?.[kind as 'punch'] ?? ATTACKS[kind]), range, contact: true };
  }
  return { attacks, signature: fighter.signature, down: fighter.down, body: fighter.body, damage: DAMAGE_SCALE * fighter.power };
}
