/** Shared eased crossfade between profile traffic and the scroll-driven guide. */
export function profileHandoff(scroll: number, experienceStart: number, height: number): number {
  const t = Math.max(0, Math.min(1, (scroll - experienceStart + height * .95) / Math.max(1, height * .9)));
  return t * t * (3 - 2 * t);
}
