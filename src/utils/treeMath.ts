import * as THREE from 'three';

/**
 * Coordinate System Single Source of Truth:
 * y = 0.000 is the exact top planar surface of the Terrazzo Pedestal.
 */
export const PEDESTAL_RADIUS = 2.55;
export const PEDESTAL_THICKNESS = 0.34;
export const PEDESTAL_WALL_RADIUS = 2.40;
export const PEDESTAL_WALL_HEIGHT = 0.95;
export const TRUNK_COLLIDER_RADIUS = 0.34;

export interface TreeTierSpec {
  index: number;
  baseY: number;
  topY: number;
  bottomR: number;
  topR: number;
  lipDrop: number;
  concavity: number;
  isApex?: boolean;
}

/**
 * 8 Turned Sculptural Tiers from y = 0.80 (bottomR = 1.68) up to y = 4.16 (bottomR = 0.39 -> soft apex)
 */
export const TREE_TIERS: TreeTierSpec[] = [
  { index: 0, baseY: 0.80, topY: 1.46, bottomR: 1.68, topR: 1.12, lipDrop: 0.055, concavity: 0.14 },
  { index: 1, baseY: 1.28, topY: 1.94, bottomR: 1.49, topR: 0.98, lipDrop: 0.052, concavity: 0.13 },
  { index: 2, baseY: 1.76, topY: 2.40, bottomR: 1.31, topR: 0.84, lipDrop: 0.048, concavity: 0.12 },
  { index: 3, baseY: 2.24, topY: 2.86, bottomR: 1.13, topR: 0.71, lipDrop: 0.045, concavity: 0.11 },
  { index: 4, baseY: 2.72, topY: 3.31, bottomR: 0.95, topR: 0.58, lipDrop: 0.042, concavity: 0.10 },
  { index: 5, baseY: 3.20, topY: 3.76, bottomR: 0.76, topR: 0.45, lipDrop: 0.038, concavity: 0.09 },
  { index: 6, baseY: 3.68, topY: 4.21, bottomR: 0.58, topR: 0.31, lipDrop: 0.034, concavity: 0.08 },
  { index: 7, baseY: 4.16, topY: 4.74, bottomR: 0.39, topR: 0.025, lipDrop: 0.030, concavity: 0.065, isApex: true },
];

export const STAR_CENTER_Y = 5.04;

/**
 * Evaluates the outer sculptural silhouette radius of the 8-tier tree at any height y.
 * Used so the spiral garland & lights hug the exact turned tiers organically.
 */
export function getTreeEnvelopeRadiusAtY(y: number): number {
  let maxR = 0.16;

  for (const tier of TREE_TIERS) {
    const low = tier.baseY - tier.lipDrop;
    const high = tier.topY;
    if (y >= low - 0.08 && y <= high + 0.05) {
      const clampedY = THREE.MathUtils.clamp(y, tier.baseY, tier.topY);
      const t = (clampedY - tier.baseY) / (tier.topY - tier.baseY);
      // Concave profile matching the lathe wall curve
      const linearR = THREE.MathUtils.lerp(tier.bottomR, tier.topR, t);
      const sag = Math.sin(t * Math.PI) * tier.concavity;
      const rAtY = Math.max(0.03, linearR - sag);
      if (rAtY > maxR) {
        maxR = rAtY;
      }
    }
  }

  // Smooth fallback interpolation if between gaps
  if (y < TREE_TIERS[0].baseY) {
    return THREE.MathUtils.lerp(1.74, TREE_TIERS[0].bottomR, THREE.MathUtils.clamp((y - 0.65) / 0.15, 0, 1));
  }
  if (y > TREE_TIERS[7].topY) {
    return 0.05;
  }

  return maxR;
}

/**
 * Builds a high-resolution Helical Plissé LatheGeometry (160 radial segments) for a single sculptural tier:
 * - Closed underside extending inward to the central trunk axis
 * - Scalloped rounded beveled outer lip
 * - Concave ascending wall carved with 32 helical Baccarat/Miyake plissé flutes for rich specular play
 * - Closed top cap into the upper tier's core
 */
export function createSculpturalTierGeometry(spec: TreeTierSpec, radialSegments = 160): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const innerR = spec.isApex ? 0.0 : 0.22;
  const underY = spec.baseY - spec.lipDrop * 0.45;

  // 1. Closed underside from trunk axis outward
  pts.push(new THREE.Vector2(innerR, underY));
  pts.push(new THREE.Vector2(spec.bottomR * 0.55, underY - 0.012));
  pts.push(new THREE.Vector2(spec.bottomR - 0.075, underY - 0.018));

  // 2. Rounded beveled outer lip (10 micro-steps around the rim)
  const lipSteps = 10;
  const lipCenterR = spec.bottomR - 0.042;
  const lipCenterY = spec.baseY + 0.006;
  const lipRadiusR = 0.044;
  const lipRadiusY = spec.lipDrop * 0.68;

  for (let i = 0; i <= lipSteps; i++) {
    const a = -Math.PI * 0.55 + (i / lipSteps) * (Math.PI * 0.72);
    const r = lipCenterR + Math.cos(a) * lipRadiusR;
    const y = lipCenterY + Math.sin(a) * lipRadiusY;
    pts.push(new THREE.Vector2(r, y));
  }

  // 3. Concave ascending wall (26 vertical profile samples)
  const wallSteps = 26;
  const wallStartY = pts[pts.length - 1].y;
  const wallStartR = pts[pts.length - 1].x;

  for (let i = 1; i <= wallSteps; i++) {
    const t = i / wallSteps;
    const easedT = t;
    const y = THREE.MathUtils.lerp(wallStartY, spec.topY, easedT);
    const linearR = THREE.MathUtils.lerp(wallStartR, spec.topR, Math.pow(easedT, 0.94));
    const concaveInward = Math.sin(easedT * Math.PI) * spec.concavity;
    const r = Math.max(spec.isApex ? 0.002 : 0.16, linearR - concaveInward);
    pts.push(new THREE.Vector2(r, y));
  }

  // 4. Soft apex dome or closed top collar back to trunk axis
  if (spec.isApex) {
    pts.push(new THREE.Vector2(0.014, spec.topY + 0.018));
    pts.push(new THREE.Vector2(0.0, spec.topY + 0.025));
  } else {
    pts.push(new THREE.Vector2(innerR, spec.topY - 0.02));
  }

  const geometry = new THREE.LatheGeometry(pts, radialSegments);

  // 5. Carve 32 Helical Plissé Architectural Flutes along outer wall & beveled rim
  const pos = geometry.attributes.position;
  const fluteCount = 32;
  const tierHeight = Math.max(0.2, spec.topY - spec.baseY);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);

    if (r > innerR + 0.06) {
      const theta = Math.atan2(z, x);
      const normY = THREE.MathUtils.clamp((y - underY) / tierHeight, 0, 1);
      // Taper flute amplitude smoothly near apex tip and inner underside seam
      const innerFade = THREE.MathUtils.smoothstep(r, innerR + 0.06, innerR + 0.24);
      const topFade = spec.isApex ? 1 - Math.pow(normY, 1.6) : 1 - Math.pow(normY, 3.2) * 0.55;
      const twist = normY * 1.45 * (spec.index % 2 === 0 ? 1 : -1);

      // Sharp sculptural plissé ridge profile: -abs(sin) creates crisp outward flutes & soft valleys
      const wave = Math.cos(theta * fluteCount + twist);
      const fluteAmp = 0.0155 * innerFade * topFade;
      const newR = r + wave * fluteAmp;
      const scale = newR / r;

      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }

  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

export interface OrnamentAnchor {
  id: number;
  tierIndex: number;
  position: [number, number, number];
  capY: number;
  radius: number;
  finishIndex: number;
}

/**
 * Generates 48 glossy spherical Christmas baubles distributed via the Golden Angle
 * hanging proudly along the outer beveled rims of tiers 0..6 so they read clearly all around the silhouette.
 */
export function generateGoldenAngleOrnaments(count = 48): OrnamentAnchor[] {
  const anchors: OrnamentAnchor[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5)); // ~2.39996 rad

  for (let i = 0; i < count; i++) {
    // Weight slightly more baubles on lower, wider tiers (0..6)
    const normalized = i / count;
    const tierFloat = Math.pow(normalized, 1.08) * 6.99;
    const tierIndex = Math.min(6, Math.floor(tierFloat));
    const tier = TREE_TIERS[tierIndex];

    const theta = i * goldenAngle + tierIndex * 0.53;
    const baseRadius = THREE.MathUtils.lerp(0.096, 0.060, tierIndex / 6);
    const sizeVariation = 0.92 + (i % 3) * 0.07;
    const baubleRadius = baseRadius * sizeVariation;

    // Position near the outer beveled rim so spherical baubles catch light & stand out in silhouette
    const radialPos = tier.bottomR - 0.036;
    const lipUnderY = tier.baseY - tier.lipDrop * 0.48;
    const wireDrop = 0.024 + (i % 2) * 0.012;
    const centerY = lipUnderY - baubleRadius - wireDrop;

    const x = Math.cos(theta) * radialPos;
    const z = Math.sin(theta) * radialPos;

    anchors.push({
      id: i,
      tierIndex,
      position: [x, centerY, z],
      capY: lipUnderY,
      radius: baubleRadius,
      finishIndex: i % 6,
    });
  }

  return anchors;
}

/**
 * Computes a safe drop coordinate above the pedestal (y = 5.6) inside the retention ring
 * and outside the sculptural tree canopy overhang where possible, so it tumbles dramatically onto the terrazzo.
 */
export function computeGiftDropSpawn(existingCount: number): {
  position: [number, number, number];
  rotation: [number, number, number];
} {
  const goldenAngle = 2.3999632;
  const angle = existingCount * goldenAngle + (Math.random() - 0.5) * 0.35;
  // Drop radius around 1.48 - 1.92 so it clears upper tiers, brushes lower rim or lands cleanly on the terrazzo slab
  const radius = 1.54 + (existingCount % 3) * 0.14 + (Math.random() - 0.5) * 0.1;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  return {
    position: [x, 5.6, z],
    rotation: [
      (Math.random() - 0.5) * 0.42,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.42,
    ],
  };
}
