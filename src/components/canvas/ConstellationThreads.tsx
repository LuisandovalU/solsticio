import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getGiftWorldPosition } from '../../utils/physicsRegistry';
import { STAR_CENTER_Y } from '../../utils/treeMath';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const MAX_THREADS = 18;
const SEGMENTS_PER_THREAD = 28;
const TOTAL_VERTS = MAX_THREADS * SEGMENTS_PER_THREAD * 2;

const THREAD_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  attribute float aIntensity;

  varying float vProgress;
  varying float vIntensity;

  void main() {
    vProgress = aProgress;
    vIntensity = aIntensity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const THREAD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform vec3 uColorGold;

  varying float vProgress;
  varying float vIntensity;

  void main() {
    if (vIntensity < 0.005) discard;

    // Traveling light pulse flowing from the gift (0.0) up into the Solstice Star (1.0)
    float pulse = fract(vProgress - uTime * 0.52);
    float spark = exp(-pow((pulse - 0.5) * 5.5, 2.0));

    float endFade = smoothstep(0.0, 0.08, vProgress) * smoothstep(1.0, 0.88, vProgress);
    float alpha = (0.18 + spark * 0.72) * vIntensity * endFade * uIntro;

    gl_FragColor = vec4(uColorGold * (1.15 + spark * 1.35), alpha);
  }
`;

/**
 * Studio-Drift-inspired fiber-optic light filaments connecting every gift on the pedestal
 * into the luminous core of the sculpture — and arcing all the way up to the PrismStar
 * whenever a gift is hovered or opened ("Donde tu gente ilumina tu invierno").
 */
export function ConstellationThreads() {
  const gifts = useSolsticioStore((s) => s.gifts);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const hoveredGiftId = useSolsticioStore((s) => s.hoveredGiftId);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);

  const linesRef = useRef<THREE.LineSegments>(null);

  useEffect(() => {
    if (linesRef.current) {
      linesRef.current.layers.set(1);
    }
  }, []);

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(TOTAL_VERTS * 3);
    const progresses = new Float32Array(TOTAL_VERTS);
    const intensities = new Float32Array(TOTAL_VERTS);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aProgress', new THREE.BufferAttribute(progresses, 1));
    geom.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));

    const u = {
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uColorGold: { value: new THREE.Color('#ffd88a') },
    };

    return { geometry: geom, uniforms: u };
  }, []);

  const giftPos = useMemo(() => new THREE.Vector3(), []);
  const p0 = useMemo(() => new THREE.Vector3(), []);
  const p1 = useMemo(() => new THREE.Vector3(), []);
  const p2 = useMemo(() => new THREE.Vector3(), []);
  const ptA = useMemo(() => new THREE.Vector3(), []);
  const ptB = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(elapsed);
    uniforms.uTime.value = elapsed;
    uniforms.uIntro.value = smoothstep(0.9, 1.85, sinceLoad);

    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const progAttr = geometry.attributes.aProgress as THREE.BufferAttribute;
    const intAttr = geometry.attributes.aIntensity as THREE.BufferAttribute;

    const posArr = posAttr.array as Float32Array;
    const progArr = progAttr.array as Float32Array;
    const intArr = intAttr.array as Float32Array;

    const atmoGain =
      atmosphere === 'solsticio' ? 1.0 : atmosphere === 'ocaso' ? 0.85 : 0.45;

    let vertCursor = 0;
    const count = Math.min(gifts.length, MAX_THREADS);

    for (let gIdx = 0; gIdx < MAX_THREADS; gIdx++) {
      if (gIdx >= count) {
        for (let s = 0; s < SEGMENTS_PER_THREAD; s++) {
          intArr[vertCursor] = 0;
          intArr[vertCursor + 1] = 0;
          vertCursor += 2;
        }
        continue;
      }

      const gift = gifts[gIdx];
      const world = getGiftWorldPosition(gift.id, giftPos);
      const isFocused = gift.id === selectedGiftId || gift.id === hoveredGiftId;

      if (!world) {
        for (let s = 0; s < SEGMENTS_PER_THREAD; s++) {
          intArr[vertCursor] = 0;
          intArr[vertCursor + 1] = 0;
          vertCursor += 2;
        }
        continue;
      }

      // Start at top of gift; if focused (hovered/selected), arc gracefully outside canopy all the way to the PrismStar!
      // At rest, weave a subtle golden root filament along the terrazzo into the brass trunk collar.
      p0.set(world.x, world.y + (gift.id === selectedGiftId ? 0.24 : 0.14), world.z);

      if (isFocused) {
        // Outward celestial arc sweeping around the fluted tiers up into the PrismStar apex
        p1.set(world.x * 1.48, 2.75, world.z * 1.48);
        p2.set(0, STAR_CENTER_Y, 0);
      } else {
        p1.set(world.x * 0.52, 0.36 + (gIdx % 3) * 0.08, world.z * 0.52);
        p2.set(0, 0.14, 0);
      }

      const threadIntensity = (isFocused ? 0.95 : 0.26) * atmoGain;

      for (let s = 0; s < SEGMENTS_PER_THREAD; s++) {
        const t0 = s / SEGMENTS_PER_THREAD;
        const t1 = (s + 1) / SEGMENTS_PER_THREAD;

        // Quadratic Bezier evaluation
        const omt0 = 1 - t0;
        ptA.set(
          omt0 * omt0 * p0.x + 2 * omt0 * t0 * p1.x + t0 * t0 * p2.x,
          omt0 * omt0 * p0.y + 2 * omt0 * t0 * p1.y + t0 * t0 * p2.y,
          omt0 * omt0 * p0.z + 2 * omt0 * t0 * p1.z + t0 * t0 * p2.z
        );

        const omt1 = 1 - t1;
        ptB.set(
          omt1 * omt1 * p0.x + 2 * omt1 * t1 * p1.x + t1 * t1 * p2.x,
          omt1 * omt1 * p0.y + 2 * omt1 * t1 * p1.y + t1 * t1 * p2.y,
          omt1 * omt1 * p0.z + 2 * omt1 * t1 * p1.z + t1 * t1 * p2.z
        );

        const i3 = vertCursor * 3;
        posArr[i3] = ptA.x;
        posArr[i3 + 1] = ptA.y;
        posArr[i3 + 2] = ptA.z;

        posArr[i3 + 3] = ptB.x;
        posArr[i3 + 4] = ptB.y;
        posArr[i3 + 5] = ptB.z;

        progArr[vertCursor] = t0;
        progArr[vertCursor + 1] = t1;

        intArr[vertCursor] = threadIntensity;
        intArr[vertCursor + 1] = threadIntensity;

        vertCursor += 2;
      }
    }

    posAttr.needsUpdate = true;
    progAttr.needsUpdate = true;
    intAttr.needsUpdate = true;
  });

  return (
    <lineSegments ref={linesRef} geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial
        vertexShader={THREAD_VERTEX_SHADER}
        fragmentShader={THREAD_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </lineSegments>
  );
}
