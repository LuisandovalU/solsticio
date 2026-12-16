import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const FIREFLY_COUNT = 220;
const ORBITAL_PEARL_COUNT = 36;

const FIREFLY_VERTEX_SHADER = /* glsl */ `
  attribute float aSeed;
  attribute float aRadius;
  attribute float aSpeed;
  attribute float aScale;

  uniform float uTime;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform float uEnergy;

  varying float vAlpha;
  varying float vGoldMix;

  void main() {
    // Anti-gravity double-helix spiral ascending from the terrazzo pedestal (y = 0.05 -> 5.5)
    float cycle = fract(aSeed + uTime * aSpeed * (0.055 + uEnergy * 0.09));
    float y = 0.06 + cycle * 5.45;

    // Taper radius gently as embers spiral toward the PrismStar apex
    float coneTaper = mix(1.05, 0.22, pow(cycle, 0.82));
    float theta = aSeed * 62.8318 + uTime * (0.32 + aSpeed * 0.25) + cycle * 7.5;
    float r = aRadius * coneTaper + sin(uTime * 1.4 + aSeed * 31.0) * 0.09;

    vec3 pos = vec3(cos(theta) * r, y, sin(theta) * r);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pulse = 0.65 + 0.35 * sin(uTime * (2.6 + aSpeed * 2.2) + aSeed * 90.0);
    float perspectiveSize = aScale * pulse * uPixelRatio * (110.0 / max(1.2, -mvPosition.z));
    gl_PointSize = clamp(perspectiveSize, 1.2, 20.0);

    float fadeEnds = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.78, cycle);
    vAlpha = fadeEnds * pulse * uIntro;
    vGoldMix = fract(aSeed * 17.3);
  }
`;

const FIREFLY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  varying float vAlpha;
  varying float vGoldMix;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Surrealist star-glow kernel: intense pinpoint filament + silky optical aura
    float core = exp(-d * d * 34.0);
    float halo = smoothstep(0.5, 0.05, d) * 0.42;
    vec3 col = mix(uColorPrimary, uColorSecondary, vGoldMix);

    gl_FragColor = vec4(col * (core * 2.1 + halo), (core + halo) * vAlpha);
  }
`;

/**
 * Surrealist Kinetic Astrolabe ("Orrery of the Winter Solstice") + Anti-Gravity Golden Embers.
 * Rendered on Layer 1 so ContactShadows ignores it while main camera + ACES Bloom render it crisply.
 */
export function CelestialAstrolabe() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);

  const rootRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Group>(null);
  const ringBRef = useRef<THREE.Group>(null);
  const ringCRef = useRef<THREE.Group>(null);
  const pearlsARef = useRef<THREE.InstancedMesh>(null);
  const pearlsBRef = useRef<THREE.InstancedMesh>(null);

  // Assign entire surrealist astrolabe hierarchy to Layer 1 (invisible to ContactShadows depth camera)
  useEffect(() => {
    rootRef.current?.traverse((obj) => {
      obj.layers.set(1);
    });
  });

  // Populate degree-tick luminous pearls along the armillary rings
  const pearlGeom = useMemo(() => new THREE.SphereGeometry(0.014, 10, 10), []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (pearlsARef.current) {
      const rA = 2.92;
      for (let i = 0; i < ORBITAL_PEARL_COUNT; i++) {
        const a = (i / ORBITAL_PEARL_COUNT) * Math.PI * 2;
        const isCardinal = i % 9 === 0;
        dummy.position.set(Math.cos(a) * rA, Math.sin(a) * rA, 0);
        dummy.scale.setScalar(isCardinal ? 1.85 : 0.72);
        dummy.updateMatrix();
        pearlsARef.current.setMatrixAt(i, dummy.matrix);
      }
      pearlsARef.current.instanceMatrix.needsUpdate = true;
    }

    if (pearlsBRef.current) {
      const rB = 3.34;
      for (let i = 0; i < ORBITAL_PEARL_COUNT; i++) {
        const a = (i / ORBITAL_PEARL_COUNT) * Math.PI * 2;
        const isCardinal = i % 6 === 0;
        dummy.position.set(Math.cos(a) * rB, Math.sin(a) * rB, 0);
        dummy.scale.setScalar(isCardinal ? 1.55 : 0.65);
        dummy.updateMatrix();
        pearlsBRef.current.setMatrixAt(i, dummy.matrix);
      }
      pearlsBRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  // Anti-gravity rising golden embers geometry & shader uniforms
  const { fireflyGeom, fireflyUniforms } = useMemo(() => {
    const positions = new Float32Array(FIREFLY_COUNT * 3);
    const seeds = new Float32Array(FIREFLY_COUNT);
    const radii = new Float32Array(FIREFLY_COUNT);
    const speeds = new Float32Array(FIREFLY_COUNT);
    const scales = new Float32Array(FIREFLY_COUNT);

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      seeds[i] = Math.random();
      radii[i] = 1.15 + Math.random() * 1.45;
      speeds[i] = 0.45 + Math.random() * 0.85;
      scales[i] = 0.55 + Math.pow(Math.random(), 1.5) * 1.35;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geom.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

    const uniforms = {
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uEnergy: { value: 0 },
      uColorPrimary: { value: new THREE.Color('#ffd98e') },
      uColorSecondary: { value: new THREE.Color('#7ee8c4') },
    };

    return { fireflyGeom: geom, fireflyUniforms: uniforms };
  }, []);

  const champagneColor = useMemo(() => new THREE.Color('#ffd98e'), []);
  const emberColor = useMemo(() => new THREE.Color('#ff9d5c'), []);
  const auroraMintColor = useMemo(() => new THREE.Color('#8bf0cb'), []);
  const warmPearlColor = useMemo(() => new THREE.Color('#fff2d6'), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(elapsed);
    const introReveal = smoothstep(0.55, 1.8, sinceLoad);

    const now = performance.now();
    const sinceShake = shakeTimestamp > 0 ? (now - shakeTimestamp) / 1000 : 999;
    const sincePulse = pulseTimestamp > 0 ? (now - pulseTimestamp) / 1000 : 999;

    const kineticBoost =
      (sinceShake < 3.0 ? Math.exp(-1.4 * sinceShake) * 3.8 : 0) +
      (sincePulse < 2.2 ? Math.exp(-1.8 * sincePulse) * 2.4 : 0);

    const speed = 1 + kineticBoost;

    // Slow, hypnotic celestial clockwork precession around the sculptural tree center (y = 2.45)
    if (ringARef.current) {
      ringARef.current.rotation.z += dt * 0.075 * speed;
      ringARef.current.rotation.y += dt * 0.045 * speed;
      ringARef.current.scale.setScalar(0.92 + 0.08 * introReveal);
    }

    if (ringBRef.current) {
      ringBRef.current.rotation.z -= dt * 0.058 * speed;
      ringBRef.current.rotation.x += dt * 0.036 * speed;
      ringBRef.current.scale.setScalar(0.9 + 0.1 * introReveal);
    }

    if (ringCRef.current) {
      ringCRef.current.rotation.y -= dt * 0.064 * speed;
      ringCRef.current.scale.setScalar(0.88 + 0.12 * introReveal);
    }

    // Update anti-gravity golden embers shader
    fireflyUniforms.uTime.value = elapsed;
    const atmoOpacity =
      atmosphere === 'solsticio' ? 0.92 : atmosphere === 'ocaso' ? 0.76 : 0.42;
    fireflyUniforms.uIntro.value = introReveal * atmoOpacity;
    fireflyUniforms.uEnergy.value = THREE.MathUtils.lerp(
      fireflyUniforms.uEnergy.value,
      Math.min(1.5, kineticBoost * 0.45),
      dt * 4
    );

    fireflyUniforms.uColorPrimary.value.lerp(
      edition === 'obsidiana' ? emberColor : champagneColor,
      dt * 3
    );
    fireflyUniforms.uColorSecondary.value.lerp(
      edition === 'cristal' && atmosphere === 'solsticio'
        ? auroraMintColor
        : warmPearlColor,
      dt * 3
    );
  });

  const ringMetalColor = edition === 'obsidiana' ? '#eab962' : '#d9b978';
  const ringOpacity = atmosphere === 'marfil' ? 0.34 : 0.48;
  const pearlHdr =
    atmosphere === 'solsticio'
      ? ([2.1, 1.72, 1.05] as [number, number, number])
      : ([1.35, 1.12, 0.72] as [number, number, number]);

  return (
    <group ref={rootRef}>
      {/* Gyroscopic Celestial Armillary Orrery centered around mid-canopy (y = 2.42) */}
      <group position={[0, 2.42, 0]}>
        {/* Inner Solstice Ecliptic Ring */}
        <group ref={ringARef} rotation={[0.58, 0.32, 0.18]}>
          <mesh>
            <torusGeometry args={[2.92, 0.0042, 12, 160]} />
            <meshStandardMaterial
              color={ringMetalColor}
              metalness={0.95}
              roughness={0.18}
              transparent
              opacity={ringOpacity}
            />
          </mesh>
          <instancedMesh
            ref={pearlsARef}
            args={[pearlGeom, undefined, ORBITAL_PEARL_COUNT]}
          >
            <meshBasicMaterial color={pearlHdr} toneMapped={false} />
          </instancedMesh>
        </group>

        {/* Middle Counter-Precessing Meridian Ring */}
        <group ref={ringBRef} rotation={[-0.46, -0.52, 0.42]}>
          <mesh>
            <torusGeometry args={[3.34, 0.0036, 12, 180]} />
            <meshStandardMaterial
              color={ringMetalColor}
              metalness={0.95}
              roughness={0.2}
              transparent
              opacity={ringOpacity * 0.85}
            />
          </mesh>
          <instancedMesh
            ref={pearlsBRef}
            args={[pearlGeom, undefined, ORBITAL_PEARL_COUNT]}
          >
            <meshBasicMaterial color={pearlHdr} toneMapped={false} />
          </instancedMesh>
        </group>

        {/* Outer Whisper-Thin Equatorial Halo Ring */}
        <group ref={ringCRef} rotation={[1.38, 0.12, -0.24]}>
          <mesh>
            <torusGeometry args={[3.78, 0.0028, 10, 180]} />
            <meshStandardMaterial
              color={ringMetalColor}
              metalness={0.92}
              roughness={0.25}
              transparent
              opacity={ringOpacity * 0.55}
            />
          </mesh>
        </group>
      </group>

      {/* 220 Anti-Gravity Rising Golden Embers spiraling upward from the Terrazzo Pedestal */}
      <points geometry={fireflyGeom} frustumCulled={false}>
        <shaderMaterial
          vertexShader={FIREFLY_VERTEX_SHADER}
          fragmentShader={FIREFLY_FRAGMENT_SHADER}
          uniforms={fireflyUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
