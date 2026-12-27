/** Wording that depends on how the player is holding the game. */
export const roundHint = (touch: boolean, matchFinished: boolean): string =>
  matchFinished ? 'Che incontro' : touch ? 'Tocca il pulsante per continuare' : 'Premi Invio o il pulsante per continuare';
export const pauseHint = (touch: boolean): string => (touch ? 'Tocca ▶ per riprendere' : 'Premi Esc o ▶ per riprendere');
export const superReady = (touch: boolean, key: string): string => `SUPER PRONTA${!touch && key ? ` · ${key}` : ''}`;
