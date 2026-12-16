/**
 * Unified 60fps pointer & mobile gyroscope (DeviceOrientation) parallax input tracker.
 * Drives subtle stereoscopic camera parallax AND 3-point studio Key Light follow.
 */
interface ParallaxState {
  targetX: number;
  targetY: number;
  currentX: number;
  currentY: number;
  hasGyro: boolean;
}

const state: ParallaxState = {
  targetX: 0,
  targetY: 0,
  currentX: 0,
  currentY: 0,
  hasGyro: false,
};

let bound = false;
let lastIntegrateAt = -1;

export function ensureParallaxListeners() {
  if (bound || typeof window === 'undefined') return;
  bound = true;

  window.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      if (state.hasGyro && e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      state.targetX = Math.max(-1, Math.min(1, nx));
      state.targetY = Math.max(-1, Math.min(1, ny));
    },
    { passive: true }
  );

  window.addEventListener(
    'deviceorientation',
    (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      state.hasGyro = true;
      // gamma: left-to-right tilt [-45..45], beta: front-to-back tilt around ~45deg holding angle
      const gx = Math.max(-1, Math.min(1, e.gamma / 28));
      const gy = Math.max(-1, Math.min(1, (45 - e.beta) / 28));
      state.targetX = gx;
      state.targetY = gy;
    },
    { passive: true }
  );
}

export function stepParallax(dt: number): { x: number; y: number } {
  ensureParallaxListeners();
  const now = performance.now();
  // Cámara y key light leen el mismo sample en el mismo frame sin integrar dos veces.
  if (now - lastIntegrateAt < 2) {
    return { x: state.currentX, y: state.currentY };
  }
  lastIntegrateAt = now;
  const k = 1 - Math.exp(-5.2 * Math.min(dt, 0.05));
  state.currentX += (state.targetX - state.currentX) * k;
  state.currentY += (state.targetY - state.currentY) * k;
  return { x: state.currentX, y: state.currentY };
}
