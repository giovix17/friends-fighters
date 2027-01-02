/** Canvas pixels per CSS pixel: up to 2, or the sprites are drawn well below their source and look soft. */
export const renderPixelRatio = (devicePixelRatio: number): number => Math.min(devicePixelRatio || 1, 2);
