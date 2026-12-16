import type { RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';

/**
 * Live imperative registry of RapierRigidBody instances keyed by Gift ID.
 * Enables zero-overhead 60fps camera tracking, cursor wind brushing, aerial 360 flips, and gift showers.
 */
const bodyMap = new Map<string, RapierRigidBody>();
const lastBrushTimeMap = new Map<string, number>();
let activeFlipState: { id: string; timeMs: number } | null = null;

export function getActiveFlipState() {
  return activeFlipState;
}

export function registerGiftBody(id: string, body: RapierRigidBody | null) {
  if (body) {
    bodyMap.set(id, body);
  } else {
    bodyMap.delete(id);
    lastBrushTimeMap.delete(id);
  }
}

export function getGiftBody(id: string): RapierRigidBody | undefined {
  return bodyMap.get(id);
}

export function getGiftWorldPosition(id: string, out = new THREE.Vector3()): THREE.Vector3 | null {
  const body = bodyMap.get(id);
  if (!body) return null;
  try {
    const t = body.translation();
    out.set(t.x, t.y, t.z);
    return out;
  } catch {
    return null;
  }
}

export function nudgeSingleGift(id: string) {
  const body = bodyMap.get(id);
  if (!body) return;
  try {
    body.wakeUp();
    const mass = Math.max(0.005, body.mass());
    const inertiaScale = mass * 0.14;
    body.applyImpulse(
      {
        x: (Math.random() - 0.5) * 0.22 * mass,
        y: 1.18 * mass,
        z: (Math.random() - 0.5) * 0.22 * mass,
      },
      true
    );
    body.applyTorqueImpulse(
      {
        x: (Math.random() - 0.5) * 0.08 * inertiaScale,
        y: (Math.random() - 0.5) * 0.14 * inertiaScale,
        z: (Math.random() - 0.5) * 0.08 * inertiaScale,
      },
      true
    );
  } catch {
    // Ignore if body is being unmounted
  }
}

/**
 * Double-click acrobatic 360-degree aerial somersault & pirouette right above the pedestal.
 */
export function flipGiftInAir(id: string): boolean {
  const body = bodyMap.get(id);
  if (!body) return false;
  try {
    body.wakeUp();
    const tr = body.translation();
    const dist = Math.hypot(tr.x, tr.z);

    // Gentle inward centering bias so the landing always stays cleanly on the terrazzo slab
    const inwardPull = dist > 1.45 ? -0.55 : 0.0;
    const dirX = dist > 0.01 ? tr.x / dist : 0;
    const dirZ = dist > 0.01 ? tr.z / dist : 0;

    // dvY ~ 4.05 m/s => ~0.55m jump apex at g = -14.8 (~0.55s airtime)
    body.setLinvel(
      {
        x: dirX * inwardPull + (Math.random() - 0.5) * 0.35,
        y: 4.05,
        z: dirZ * inwardPull + (Math.random() - 0.5) * 0.35,
      },
      true
    );

    // ~12.4 rad/s * 0.55s ~= 2*PI rad (full crisp 360° aerial flip + subtle pirouette twist)
    const flipDir = Math.random() > 0.5 ? 1 : -1;
    const twistDir = Math.random() > 0.5 ? 1 : -1;
    body.setAngvel(
      {
        x: flipDir * 12.4,
        y: twistDir * 5.6,
        z: (Math.random() - 0.5) * 2.4,
      },
      true
    );
    activeFlipState = { id, timeMs: performance.now() };
    return true;
  } catch {
    return false;
  }
}

/**
 * Interactive cursor wind / fast pointer sweep: imparts a calibrated directional push & spin
 * to any gift within proximity of a fast-moving 3D cursor ray across the pedestal.
 */
export function brushGiftsNearCursor(
  cursorWorldPos: THREE.Vector3,
  velX: number,
  velZ: number
): string[] {
  const speed = Math.hypot(velX, velZ);
  if (speed < 1.75) return [];

  const now = performance.now();
  const nudgedIds: string[] = [];

  // Normalize & cap effective push velocity so fast flicks feel crisp without launching gifts off-slab
  const dirX = velX / speed;
  const dirZ = velZ / speed;
  const strength = Math.min(1.0, (speed - 1.5) / 11.0);
  const pushSpeed = 0.85 + strength * 1.45;

  bodyMap.forEach((body, id) => {
    try {
      const lastAt = lastBrushTimeMap.get(id) ?? 0;
      if (now - lastAt < 135) return;

      const tr = body.translation();
      if (tr.y > 0.95 || tr.y < -0.2) return;

      const dx = tr.x - cursorWorldPos.x;
      const dz = tr.z - cursorWorldPos.z;
      const distToCursor = Math.hypot(dx, dz);

      if (distToCursor < 0.46) {
        lastBrushTimeMap.set(id, now);
        body.wakeUp();
        const mass = Math.max(0.005, body.mass());
        const falloff = 1 - (distToCursor / 0.46) * 0.45;

        // Attenuate outward component near outer brass inlay ring (r > 1.85) to keep gifts comfortably inside
        const rFromCenter = Math.hypot(tr.x, tr.z);
        let effDirX = dirX;
        let effDirZ = dirZ;
        if (rFromCenter > 1.82) {
          const radNormX = tr.x / rFromCenter;
          const radNormZ = tr.z / rFromCenter;
          const outwardDot = effDirX * radNormX + effDirZ * radNormZ;
          if (outwardDot > 0) {
            effDirX -= radNormX * outwardDot * 0.85;
            effDirZ -= radNormZ * outwardDot * 0.85;
          }
        }

        body.applyImpulse(
          {
            x: effDirX * pushSpeed * falloff * mass,
            y: (0.62 + strength * 0.58) * falloff * mass,
            z: effDirZ * pushSpeed * falloff * mass,
          },
          true
        );

        // Tangential spin so Orbs roll and boxes pivot organically as the cursor brushes past
        const inertiaScale = mass * 0.16;
        const crossSpin = dx * effDirZ - dz * effDirX;
        body.applyTorqueImpulse(
          {
            x: effDirZ * 0.28 * inertiaScale,
            y: crossSpin * 1.15 * inertiaScale,
            z: -effDirX * 0.28 * inertiaScale,
          },
          true
        );

        nudgedIds.push(id);
      }
    } catch {
      // Ignore disposed bodies
    }
  });

  return nudgedIds;
}

/**
 * Rains a subset of existing gifts from the sky when the pedestal already holds a full collection,
 * allowing infinite secret 'Lluvia de regalos' triggers at 60fps.
 */
export function recycleExistingGiftsAsRain(count = 4) {
  const entries = Array.from(bodyMap.entries());
  if (entries.length === 0) return;

  const picked = entries.slice(-count);
  picked.forEach(([, body], idx) => {
    window.setTimeout(() => {
      try {
        const angle = idx * 2.39996 + Math.random() * 0.8;
        const radius = 1.38 + (idx % 3) * 0.18;
        body.wakeUp();
        body.setTranslation(
          {
            x: Math.cos(angle) * radius,
            y: 5.35 + idx * 0.25,
            z: Math.sin(angle) * radius,
          },
          true
        );
        body.setLinvel({ x: 0, y: -0.4, z: 0 }, true);
        body.setAngvel(
          {
            x: (Math.random() - 0.5) * 2.6,
            y: (Math.random() - 0.5) * 3.0,
            z: (Math.random() - 0.5) * 2.6,
          },
          true
        );
      } catch {
        // Ignore if unmounted
      }
    }, idx * 210);
  });
}

export function shakeAllGiftBodies() {
  bodyMap.forEach((body) => {
    try {
      body.wakeUp();
      const mass = Math.max(0.005, body.mass());
      const inertiaScale = mass * 0.16;
      const t = body.translation();

      const dist = Math.hypot(t.x, t.z);
      const radialPull = dist > 1.35 ? -0.65 : 0.15;
      const dirX = dist > 0.01 ? t.x / dist : 0;
      const dirZ = dist > 0.01 ? t.z / dist : 0;

      const dvX = dirX * radialPull + (Math.random() - 0.5) * 0.75;
      const dvY = 2.25 + Math.random() * 0.85;
      const dvZ = dirZ * radialPull + (Math.random() - 0.5) * 0.75;

      body.applyImpulse(
        {
          x: dvX * mass,
          y: dvY * mass,
          z: dvZ * mass,
        },
        true
      );
      body.applyTorqueImpulse(
        {
          x: (Math.random() - 0.5) * 0.32 * inertiaScale,
          y: (Math.random() - 0.5) * 0.45 * inertiaScale,
          z: (Math.random() - 0.5) * 0.32 * inertiaScale,
        },
        true
      );
    } catch {
      // Ignore disposed bodies
    }
  });
}
