import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { PEDESTAL_RADIUS } from '../../utils/treeMath';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const CAUSTICS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vLocalXZ;

  void main() {
    vUv = uv;
    vLocalXZ = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CAUSTICS_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntro;
  uniform float uOpacity;
  uniform float uShockwaveTime;
  uniform vec2 uCursorXZ;
  uniform float uCursorStrength;
  uniform vec3 uGoldColor;
  uniform vec3 uAccentColor;

  varying vec2 vUv;
  varying vec2 vLocalXZ;

  // Smooth cellular caustic interference pattern
  float causticPattern(vec2 p, float t) {
    float v = 0.0;
    vec2 uv = p * 2.35;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      uv += vec2(
        sin(uv.y * 1.9 + t * (0.55 + fi * 0.18) + fi * 1.7),
        cos(uv.x * 2.1 - t * (0.48 + fi * 0.15) + fi * 2.3)
      ) * 0.42;
      v += 1.0 / (1.0 + pow(abs(sin(uv.x * 2.2) + cos(uv.y * 2.2)) * 4.5, 1.65));
    }
    return v / 3.0;
  }

  void main() {
    // Plane geometry is rotated -PI/2 around X, so vLocalXZ.x = world X, vLocalXZ.y = -world Z
    vec2 worldXZ = vec2(vLocalXZ.x, -vLocalXZ.y);
    float r = length(worldXZ);
    if (r > 2.46 || r < 0.36) discard;

    float angle = atan(worldXZ.y, worldXZ.x);

    // 1. Refractive Liquid Gold Caustics projected through the tree onto the terrazzo stone
    float c1 = causticPattern(worldXZ * 0.88, uTime * 0.72);
    float c2 = causticPattern(worldXZ * 1.25 + vec2(1.4, -0.8), -uTime * 0.54);
    float caustic = pow(clamp((c1 + c2) * 0.58, 0.0, 1.0), 2.1);

    float radialMask = smoothstep(0.38, 0.72, r) * smoothstep(2.44, 1.88, r);

    // 2. Surrealist Astronomical Solstice Sundial Rings & 24 Fine Azimuthal Rays
    float ringInner = smoothstep(0.012, 0.002, abs(r - 0.92)) * 0.55;
    float ringMid = smoothstep(0.011, 0.002, abs(r - 1.68)) * 0.48;
    float ticks = pow(max(0.0, cos(angle * 24.0 + uTime * 0.12)), 28.0)
                  * smoothstep(0.05, 0.0, abs(r - 2.12)) * 0.75;

    // 3. Expanding Golden Shockwave Ripple on Shake / Edition Shift / Gift Drop
    float ripple = 0.0;
    if (uShockwaveTime < 2.2) {
      float waveR = 0.38 + uShockwaveTime * 1.45;
      float ringDist = abs(r - waveR);
      float decay = exp(-1.35 * uShockwaveTime);
      ripple = smoothstep(0.14, 0.0, ringDist) * decay * 1.35;
    }

    // 4. Interactive Cursor Aura Wake across the Terrazzo Stone
    float cursorDist = length(worldXZ - uCursorXZ);
    float cursorHalo = exp(-cursorDist * cursorDist * 5.2) * uCursorStrength * 0.85;
    float cursorRing = smoothstep(0.035, 0.004, abs(cursorDist - 0.24)) * uCursorStrength * 0.55;

    float totalEnergy =
      caustic * radialMask * 0.62 +
      (ringInner + ringMid + ticks) * 0.55 +
      ripple +
      cursorHalo +
      cursorRing;

    vec3 col = mix(uGoldColor, uAccentColor, clamp(ripple * 0.6 + caustic * 0.35, 0.0, 1.0));
    float alpha = clamp(totalEnergy * uOpacity * uIntro, 0.0, 0.88);

    gl_FragColor = vec4(col * (1.0 + ripple * 0.8), alpha);
  }
`;

/**
 * Living Refractive Caustics, Solstice Sundial & Interactive Cursor Light Wake on the Terrazzo Slab.
 * Placed at y = 0.0018 on Layer 1 so it never interferes with ContactShadows or raycast clicks.
 */
export function SolsticeCausticsRing() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);

  const meshRef = useRef<THREE.Mesh>(null);
  const { camera, gl } = useThree();

  const floorPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hitVec = useMemo(() => new THREE.Vector3(), []);

  const targetCursorXZ = useRef(new THREE.Vector2(0, 0));
  const cursorHoverActive = useRef(false);

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.layers.set(1);
    }
  }, []);

  useEffect(() => {
    const dom = gl.domElement;
    const onMove = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(floorPlane, hitVec);
      if (hit && Math.hypot(hit.x, hit.z) < PEDESTAL_RADIUS) {
        targetCursorXZ.current.set(hit.x, hit.z);
        cursorHoverActive.current = true;
      } else {
        cursorHoverActive.current = false;
      }
    };
    const onLeave = () => {
      cursorHoverActive.current = false;
    };

    dom.addEventListener('pointermove', onMove, { passive: true });
    dom.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerleave', onLeave);
    };
  }, [camera, gl, floorPlane, hitVec, ndc, raycaster]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uOpacity: { value: 0.55 },
      uShockwaveTime: { value: 99 },
      uCursorXZ: { value: new THREE.Vector2(0, 0) },
      uCursorStrength: { value: 0 },
      uGoldColor: { value: new THREE.Color('#ffd584') },
      uAccentColor: { value: new THREE.Color('#6fe3bd') },
    }),
    []
  );

  const goldStd = useMemo(() => new THREE.Color('#ffd584'), []);
  const goldEmber = useMemo(() => new THREE.Color('#ff9b54'), []);
  const emeraldGlass = useMemo(() => new THREE.Color('#66e3ba'), []);
  const champagneAccent = useMemo(() => new THREE.Color('#fff0cc'), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(elapsed);

    uniforms.uTime.value = elapsed;
    uniforms.uIntro.value = smoothstep(0.25, 1.5, sinceLoad);

    const lastEvent = Math.max(pulseTimestamp, shakeTimestamp);
    uniforms.uShockwaveTime.value =
      lastEvent > 0 ? (performance.now() - lastEvent) / 1000 : 99;

    const targetOpacity =
      edition === 'cristal'
        ? atmosphere === 'marfil'
          ? 0.42
          : 0.78
        : atmosphere === 'marfil'
          ? 0.24
          : 0.54;

    uniforms.uOpacity.value = THREE.MathUtils.lerp(
      uniforms.uOpacity.value,
      targetOpacity,
      dt * 3.5
    );

    uniforms.uCursorXZ.value.lerp(targetCursorXZ.current, dt * 12);
    uniforms.uCursorStrength.value = THREE.MathUtils.lerp(
      uniforms.uCursorStrength.value,
      cursorHoverActive.current ? 1.0 : 0.0,
      dt * 6
    );

    uniforms.uGoldColor.value.lerp(
      edition === 'obsidiana' ? goldEmber : goldStd,
      dt * 3
    );
    uniforms.uAccentColor.value.lerp(
      edition === 'cristal' ? emeraldGlass : champagneAccent,
      dt * 3
    );
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, 0.0018, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => null}
    >
      <planeGeometry args={[PEDESTAL_RADIUS * 2, PEDESTAL_RADIUS * 2, 1, 1]} />
      <shaderMaterial
        vertexShader={CAUSTICS_VERTEX_SHADER}
        fragmentShader={CAUSTICS_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
