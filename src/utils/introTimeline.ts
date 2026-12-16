/**
 * Shared frame-accurate clock & analytical underdamped spring curves for the cinematic opening sequence.
 * Synchronizes the overhead camera crane dolly-in, elastic spring cascade of all 8 porcelain tiers & gifts,
 * ascending 60-bulb golden wave, PrismStar ignition, and staggered UI reveal.
 */
export const INTRO_DURATION_SECONDS = 1.95;

let introOriginTime: number | null = null;

export function resetIntroTimeline() {
  introOriginTime = null;
}

export function getIntroElapsed(clockElapsedTime: number): number {
  if (introOriginTime === null) {
    introOriginTime = clockElapsedTime;
  }
  return Math.max(0, clockElapsedTime - introOriginTime);
}

/**
 * Silky cinematic ease-out curve for overhead camera crane dolly-in
 */
export function easeOutQuint(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - clamped, 4.2);
}

/**
 * Smooth S-curve for light energy buildup
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Analytical underdamped spring evaluation (0 -> ~1.055 overshoot -> 1.0 settle)
 * Used for Active Theory / Apple-style cascading elastic emergence of sculptural tiers and gifts.
 */
export function evaluateElasticSpring(
  elapsed: number,
  delay: number,
  duration = 0.82
): number {
  const local = (elapsed - delay) / duration;
  if (local <= 0) return 0;
  if (local >= 1.35) return 1;

  // Underdamped harmonic oscillator: 1 - exp(-zeta * w * t) * (cos(wd * t) + (zeta*w/wd)*sin(wd * t))
  const decay = Math.exp(-5.4 * local);
  const freq = 9.2;
  return 1 - decay * (Math.cos(freq * local) + 0.32 * Math.sin(freq * local));
}
