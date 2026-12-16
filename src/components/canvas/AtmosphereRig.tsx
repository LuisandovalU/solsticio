import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import type { AtmosphereMode } from '../../types/solsticio';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';
import { stepParallax } from '../../utils/parallaxInput';
import { getActiveFlipState, getGiftWorldPosition } from '../../utils/physicsRegistry';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uBottomColor;
  uniform float uAuroraWeight;
  uniform float uOcasoWeight;

  varying vec3 vWorldPos;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash3(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // 5-octave fBM for flowing Nordic Aurora curtains
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = dir.y;

    // Smooth vertical sky gradient
    vec3 sky = mix(uHorizonColor, uTopColor, smoothstep(-0.02, 0.68, max(h, -0.02)));
    sky = mix(uBottomColor, sky, smoothstep(-0.35, 0.04, h));

    // Warm sunset band in Ocaso mode
    if (uOcasoWeight > 0.005) {
      float sunsetGlow = pow(max(0.0, 1.0 - abs(h - 0.07) * 3.2), 2.2);
      float sunAzimuth = smoothstep(-0.4, 0.95, dot(normalize(vec2(dir.x, dir.z)), normalize(vec2(-0.75, -0.65))));
      vec3 terracottaBand = mix(vec3(0.58, 0.25, 0.16), vec3(0.95, 0.56, 0.34), sunAzimuth);
      sky += terracottaBand * sunsetGlow * 0.48 * uOcasoWeight;
    }

    // Nordic Aurora Borealis + Twinkling Starfield in Solsticio mode
    if (uAuroraWeight > 0.005 && h > -0.04) {
      // Twinkling crisp stars
      vec3 starCell = floor(dir * 215.0);
      float starSeed = hash3(starCell);
      if (starSeed > 0.9925) {
        vec3 cellCenter = (starCell + 0.5) / 215.0;
        float dist = length(dir - normalize(cellCenter)) * 215.0;
        float starPoint = smoothstep(0.45, 0.05, dist);
        float twinkle = 0.45 + 0.55 * sin(uTime * (1.4 + fract(starSeed * 91.7) * 3.8) + starSeed * 120.0);
        float horizonFade = smoothstep(0.02, 0.26, h);
        vec3 starTint = mix(vec3(0.90, 0.94, 1.0), vec3(1.0, 0.89, 0.72), fract(starSeed * 37.0));
        sky += starTint * starPoint * twinkle * horizonFade * 1.15 * uAuroraWeight;
      }

      // Flowing Aurora Borealis fBM curtains (Emerald Green + Champagne Gold)
      vec2 uv = dir.xz / (h + 0.34);
      float drift = uTime * 0.048;

      float curtainA = fbm(uv * 1.35 + vec2(drift, -drift * 0.6));
      float curtainB = fbm(uv * 2.45 - vec2(drift * 0.8, drift * 1.1) + curtainA * 1.15);

      // Vertical ribbon striations characteristic of borealis rays
      float ribbon = smoothstep(0.44, 0.84, curtainB) * smoothstep(0.03, 0.38, h) * smoothstep(0.92, 0.32, h);
      float secondaryVeil = smoothstep(0.50, 0.88, curtainA) * smoothstep(0.08, 0.52, h) * 0.65;

      vec3 emerald = vec3(0.06, 0.66, 0.45);
      vec3 champagneGold = vec3(0.96, 0.79, 0.46);
      vec3 borealisMix = mix(emerald, champagneGold, smoothstep(0.48, 0.82, curtainA));

      sky += borealisMix * (ribbon * 0.58 + secondaryVeil * 0.24) * uAuroraWeight;

      // Surrealist Golden Shooting Star / Solstice Meteor gliding silently every ~5.8s
      float meteorCycle = mod(uTime, 5.8);
      if (meteorCycle < 1.15 && h > 0.14) {
        float mp = meteorCycle / 1.15;
        float cycleId = floor(uTime / 5.8);
        float angleSeed = hash(vec2(cycleId, 7.13)) * 6.2831;
        vec3 startDir = normalize(vec3(cos(angleSeed) * 0.72, 0.62, sin(angleSeed) * 0.72));
        vec3 endDir = normalize(startDir + vec3(-sin(angleSeed) * 0.48, -0.24, cos(angleSeed) * 0.48));
        vec3 headDir = normalize(mix(startDir, endDir, mp));
        vec3 tailDir = normalize(mix(startDir, endDir, max(0.0, mp - 0.18)));

        // Distance from current sky ray to meteor segment [tailDir -> headDir]
        vec3 seg = headDir - tailDir;
        float segLenSq = max(0.0001, dot(seg, seg));
        float proj = clamp(dot(dir - tailDir, seg) / segLenSq, 0.0, 1.0);
        vec3 closest = normalize(tailDir + seg * proj);
        float dLine = length(dir - closest);

        float streak = smoothstep(0.0075, 0.0006, dLine) * pow(proj, 1.8);
        float fadeMeteor = sin(mp * 3.14159);
        sky += vec3(1.0, 0.90, 0.68) * streak * fadeMeteor * 1.65 * uAuroraWeight;
      }
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

interface AtmosphereTarget {
  topColor: THREE.Color;
  horizonColor: THREE.Color;
  bottomColor: THREE.Color;
  auroraWeight: number;
  ocasoWeight: number;
  envIntensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPos: THREE.Vector3;
  fillColor: THREE.Color;
  fillIntensity: number;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  innerTreeLightIntensity: number;
}

const TARGETS: Record<AtmosphereMode, AtmosphereTarget> = {
  marfil: {
    topColor: new THREE.Color('#eae9e4'),
    horizonColor: new THREE.Color('#e4e4df'),
    bottomColor: new THREE.Color('#d6d4cd'),
    auroraWeight: 0.0,
    ocasoWeight: 0.0,
    envIntensity: 0.92,
    keyColor: new THREE.Color('#fffaf0'),
    keyIntensity: 2.35,
    keyPos: new THREE.Vector3(4.8, 9.2, 5.4),
    fillColor: new THREE.Color('#eef2f5'),
    fillIntensity: 0.85,
    ambientColor: new THREE.Color('#f4f2ec'),
    ambientIntensity: 0.52,
    innerTreeLightIntensity: 0.35,
  },
  ocaso: {
    topColor: new THREE.Color('#1a1c2c'),
    horizonColor: new THREE.Color('#3b231e'),
    bottomColor: new THREE.Color('#1b1210'),
    auroraWeight: 0.06,
    ocasoWeight: 1.0,
    envIntensity: 0.46,
    keyColor: new THREE.Color('#ffaf73'),
    keyIntensity: 2.75,
    keyPos: new THREE.Vector3(-7.4, 3.3, -4.2),
    fillColor: new THREE.Color('#7a5b73'),
    fillIntensity: 0.55,
    ambientColor: new THREE.Color('#3d2926'),
    ambientIntensity: 0.34,
    innerTreeLightIntensity: 1.35,
  },
  solsticio: {
    topColor: new THREE.Color('#050811'),
    horizonColor: new THREE.Color('#0b111d'),
    bottomColor: new THREE.Color('#05060a'),
    auroraWeight: 1.0,
    ocasoWeight: 0.0,
    envIntensity: 0.22,
    keyColor: new THREE.Color('#9db9d8'),
    keyIntensity: 0.58,
    keyPos: new THREE.Vector3(3.5, 8.0, -5.0),
    fillColor: new THREE.Color('#2f594b'),
    fillIntensity: 0.36,
    ambientColor: new THREE.Color('#161f33'),
    ambientIntensity: 0.28,
    innerTreeLightIntensity: 2.35,
  },
};

export function AtmosphereRig() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const { scene } = useThree();

  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const innerLowRef = useRef<THREE.PointLight>(null);
  const innerMidRef = useRef<THREE.PointLight>(null);
  const innerHighRef = useRef<THREE.PointLight>(null);
  const giftFocusLightRef = useRef<THREE.PointLight>(null);
  const focusPosVec = useRef(new THREE.Vector3());

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTopColor: { value: TARGETS.solsticio.topColor.clone() },
      uHorizonColor: { value: TARGETS.solsticio.horizonColor.clone() },
      uBottomColor: { value: TARGETS.solsticio.bottomColor.clone() },
      uAuroraWeight: { value: 1.0 },
      uOcasoWeight: { value: 0.0 },
    }),
    []
  );

  const emberInnerColor = useMemo(() => new THREE.Color('#ff8f48'), []);
  const champagneInnerColor = useMemo(() => new THREE.Color('#ffcf87'), []);
  const rimColorDay = useMemo(() => new THREE.Color('#d5e3f4'), []);
  const rimColorNight = useMemo(() => new THREE.Color('#8eadd4'), []);
  const rimBasePos = useMemo(() => new THREE.Vector3(-6.6, 5.8, -7.4), []);
  const keyDesired = useRef(new THREE.Vector3());
  const rimDesired = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const sinceLoad = getIntroElapsed(state.clock.getElapsedTime());
    const k = 1 - Math.exp(-3.4 * dt);
    const target = TARGETS[atmosphere];

    uniforms.uTime.value += dt;
    uniforms.uTopColor.value.lerp(target.topColor, k);
    uniforms.uHorizonColor.value.lerp(target.horizonColor, k);
    uniforms.uBottomColor.value.lerp(target.bottomColor, k);
    uniforms.uAuroraWeight.value = THREE.MathUtils.lerp(
      uniforms.uAuroraWeight.value,
      target.auroraWeight,
      k
    );
    uniforms.uOcasoWeight.value = THREE.MathUtils.lerp(
      uniforms.uOcasoWeight.value,
      target.ocasoWeight,
      k
    );

    // Smooth IBL intensity transition
    scene.environmentIntensity = THREE.MathUtils.lerp(
      scene.environmentIntensity ?? 0.5,
      target.envIntensity,
      k
    );

    const parallax = stepParallax(dt);

    if (keyLightRef.current) {
      keyDesired.current.copy(target.keyPos);
      keyDesired.current.x += parallax.x * 1.15;
      keyDesired.current.z += parallax.y * 0.65;
      keyLightRef.current.color.lerp(target.keyColor, k);
      keyLightRef.current.intensity = THREE.MathUtils.lerp(
        keyLightRef.current.intensity,
        target.keyIntensity,
        k
      );
      keyLightRef.current.position.lerp(keyDesired.current, k);
    }

    if (rimLightRef.current) {
      const rimIntensity = atmosphere === 'marfil' ? 0.62 : atmosphere === 'ocaso' ? 0.9 : 1.4;
      rimDesired.current.copy(rimBasePos);
      rimDesired.current.x += parallax.x * -0.75;
      rimDesired.current.y += parallax.y * 0.4;
      rimLightRef.current.color.lerp(atmosphere === 'solsticio' ? rimColorNight : rimColorDay, k);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(
        rimLightRef.current.intensity,
        rimIntensity,
        k
      );
      rimLightRef.current.position.lerp(rimDesired.current, k);
    }

    if (fillLightRef.current) {
      fillLightRef.current.color.lerp(target.fillColor, k);
      fillLightRef.current.intensity = THREE.MathUtils.lerp(
        fillLightRef.current.intensity,
        target.fillIntensity,
        k
      );
    }

    if (ambientLightRef.current) {
      ambientLightRef.current.color.lerp(target.ambientColor, k);
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(
        ambientLightRef.current.intensity,
        target.ambientIntensity,
        k
      );
    }

    // 3 warm internal tree point lights (warmer ember tone in Obsidiana, stronger refraction in Cristal)
    const editionMult = edition === 'cristal' ? 1.28 : edition === 'obsidiana' ? 1.15 : 1.0;
    const desiredInner = target.innerTreeLightIntensity * editionMult;
    const desiredInnerColor = edition === 'obsidiana' ? emberInnerColor : champagneInnerColor;
    const breath = 1 + Math.sin(uniforms.uTime.value * 1.7) * 0.06;

    const lights = [
      { ref: innerLowRef, weight: 1.15, introGate: smoothstep(0.10, 0.55, sinceLoad) },
      { ref: innerMidRef, weight: 1.0, introGate: smoothstep(0.52, 1.02, sinceLoad) },
      { ref: innerHighRef, weight: 0.82, introGate: smoothstep(0.96, 1.44, sinceLoad) },
    ];

    for (const item of lights) {
      if (item.ref.current) {
        item.ref.current.color.lerp(desiredInnerColor, k);
        const targetIntensity = desiredInner * item.weight * breath * item.introGate;
        item.ref.current.intensity =
          sinceLoad < 2.0
            ? targetIntensity
            : THREE.MathUtils.lerp(item.ref.current.intensity, targetIntensity, k);
      }
    }

    // Single persistent shared Gift Focus PointLight (keeps NUM_POINT_LIGHTS constant -> zero GLSL shader recompiles!)
    if (giftFocusLightRef.current) {
      const flipState = getActiveFlipState();
      const flipElapsed = flipState ? (performance.now() - flipState.timeMs) / 1000 : 999;

      if (selectedGiftId) {
        const pos = getGiftWorldPosition(selectedGiftId, focusPosVec.current);
        if (pos) {
          giftFocusLightRef.current.position.set(pos.x, pos.y + 0.14, pos.z);
        }
        giftFocusLightRef.current.intensity = THREE.MathUtils.lerp(
          giftFocusLightRef.current.intensity,
          3.6,
          dt * 10
        );
      } else if (flipState && flipElapsed < 0.85) {
        const pos = getGiftWorldPosition(flipState.id, focusPosVec.current);
        if (pos) {
          giftFocusLightRef.current.position.set(pos.x, pos.y + 0.08, pos.z);
        }
        giftFocusLightRef.current.intensity = (1 - flipElapsed / 0.85) * 2.8;
      } else {
        giftFocusLightRef.current.intensity = THREE.MathUtils.lerp(
          giftFocusLightRef.current.intensity,
          0,
          dt * 10
        );
      }
    }
  });

  return (
    <>
      {/* Procedural Sky Dome with Nordic Aurora Borealis & Starfield Shader */}
      <mesh scale={48} frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          vertexShader={SKY_VERTEX_SHADER}
          fragmentShader={SKY_FRAGMENT_SHADER}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* 100% Procedural Studio IBL Environment (Zero external HDR dependencies) */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#1d1d1b']} />
        {/* Overhead editorial softbox */}
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#fff9ef"
          scale={[10, 10, 1]}
          position={[0, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Left key studio diffuser */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffeedb"
          scale={[6, 9, 1]}
          position={[-7, 3.5, 4]}
          target={[0, 2, 0]}
        />
        {/* Right cool architectural rim strip for glass refraction & ceramic highlights */}
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#dce8f5"
          scale={[4, 10, 1]}
          position={[7.5, 4, -3]}
          target={[0, 2.2, 0]}
        />
        {/* Warm champagne ground bounce */}
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#e8cba1"
          scale={8}
          position={[0, -4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
        {/* Back highlight accent */}
        <Lightformer
          form="circle"
          intensity={1.7}
          color="#fff2dd"
          scale={3.5}
          position={[0, 5.5, -8]}
          target={[0, 2.5, 0]}
        />
      </Environment>

      {/* Direct Architectural Lighting */}
      <ambientLight ref={ambientLightRef} intensity={0.2} />

      <directionalLight
        ref={keyLightRef}
        position={[4.8, 9.2, 5.4]}
        intensity={1.5}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-4.2}
        shadow-camera-right={4.2}
        shadow-camera-top={6.2}
        shadow-camera-bottom={-2.2}
        shadow-bias={-0.0003}
      />

      <directionalLight ref={fillLightRef} position={[-5.5, 4.2, -4.5]} intensity={0.45} />

      {/* Rim frío: separa la silueta del fondo sin competir con la key cálida */}
      <directionalLight
        ref={rimLightRef}
        position={[-6.6, 5.8, -7.4]}
        intensity={0.7}
        color="#c5d4ea"
      />

      {/* 3 Warm Internal Sculptural Tree Point Lights (Ignite sequentially bottom-to-top during 1.8s intro) */}
      <pointLight
        ref={innerLowRef}
        position={[0, 1.18, 0]}
        intensity={0}
        distance={6.8}
        decay={1.65}
        color="#ffcf87"
      />
      <pointLight
        ref={innerMidRef}
        position={[0, 2.48, 0]}
        intensity={0}
        distance={6.2}
        decay={1.7}
        color="#ffcf87"
      />
      <pointLight
        ref={innerHighRef}
        position={[0, 3.74, 0]}
        intensity={0}
        distance={5.6}
        decay={1.75}
        color="#ffcf87"
      />

      {/* Persistent Shared Focus Light for Open or Flipping Gifts (zero dynamic light count changes) */}
      <pointLight
        ref={giftFocusLightRef}
        position={[0, 0.25, 0]}
        intensity={0}
        distance={2.4}
        decay={1.8}
        color="#ffd38c"
      />
    </>
  );
}
