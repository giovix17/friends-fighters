/** The on screen analogue stick, expressed as the keys it holds down. */
export function stickKeys(dx: number, dy: number, radius: number): string[] {
  const x = dx / radius;
  const y = dy / radius;
  const keys: string[] = [];
  if (x < -0.28) keys.push('KeyA');
  if (x > 0.28) keys.push('KeyD');
  if (y < -0.55) keys.push('KeyW'); // flick up to jump
  if (y > 0.5) keys.push('KeyS'); // pull down to guard
  return keys;
}
