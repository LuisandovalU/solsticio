import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';

const SNOW_COUNT = 750;

const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aRadiusOffset;

  uniform float uTime;
  uniform float uSwirlTime;
  uniform float uPixelRatio;
  uniform float uOpacity;

  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Continuous vertical snow fall wrapped within [-0.6, 8.4] (height span = 9.0)
    float spanY = 9.0;
    float fall = mod(pos.y - uSwirlTime * aSpeed, spanY) - 0.6;
    pos.y = fall;

    // Organic sinusoidal vortex swirl around the sculptural tree
    float swirlAngle = uSwirlTime * 0.22 * aSpeed + aPhase + fall * 0.25;
    pos.x += sin(swirlAngle) * aRadiusOffset;
    pos.z += cos(swirlAngle * 0.88 + aPhase) * aRadiusOffset;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Photographic perspective point size
    float perspectiveSize = aScale * uPixelRatio * (135.0 / max(1.2, -mvPosition.z));
    gl_PointSize = clamp(perspectiveSize, 1.5, 26.0);

    // Gentle fade near floor & upper ceiling + depth bokeh softness
    float heightFade = smoothstep(-0.55, 0.35, fall) * smoothstep(8.35, 6.8, fall);
    vAlpha = heightFade * uOpacity;
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTint;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    // Soft photographic lens bokeh disc (brighter core + feathered optical halo)
    float core = smoothstep(0.5, 0.06, dist);
    float rim = smoothstep(0.5, 0.34, dist) * 0.25;
    float alpha = (core * 0.82 + rim) * vAlpha;

    gl_FragColor = vec4(uTint, alpha);
  }
`;

export function VolumetricSnow() {
  const snowEnabled = useSolsticioStore((s) => s.snowEnabled);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);

  const accumulatedSwirlTime = useRef(0);

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(SNOW_COUNT * 3);
    const scales = new Float32Array(SNOW_COUNT);
    const phases = new Float32Array(SNOW_COUNT);
    const speeds = new Float32Array(SNOW_COUNT);
    const radiusOffsets = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      // Distribute in a wide gallery cylinder around pedestal & camera foreground
      const r = 0.45 + Math.sqrt(Math.random()) * 6.4;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.random() * 9.0 - 0.6;
      positions[i * 3 + 2] = Math.sin(theta) * r;

      scales[i] = 0.45 + Math.pow(Math.random(), 1.6) * 1.45;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.34 + Math.random() * 0.52;
      radiusOffsets[i] = 0.14 + Math.random() * 0.38;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aRadiusOffset', new THREE.BufferAttribute(radiusOffsets, 1));

    const u = {
      uTime: { value: 0 },
      uSwirlTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 0.78 },
      uTint: { value: new THREE.Color('#f7f4ec') },
    };

    return { geometry: geom, uniforms: u };
  }, []);

  const marfilSnowTint = useMemo(() => new THREE.Color('#ffffff'), []);
  const ocasoSnowTint = useMemo(() => new THREE.Color('#ffe6d1'), []);
  const solsticioSnowTint = useMemo(() => new THREE.Color('#eef4ff'), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = performance.now();
    const sinceShake = shakeTimestamp > 0 ? (now - shakeTimestamp) / 1000 : 999;

    // Real-time accelerated snow flurry gust when shaking the tree
    const gustMultiplier = sinceShake < 3.0 ? 1 + Math.exp(-1.35 * sinceShake) * 4.4 : 1.0;

    uniforms.uTime.value += dt;
    accumulatedSwirlTime.current += dt * gustMultiplier;
    uniforms.uSwirlTime.value = accumulatedSwirlTime.current;

    const targetOpacity = snowEnabled
      ? atmosphere === 'marfil'
        ? 0.62
        : 0.82
      : 0.0;

    uniforms.uOpacity.value = THREE.MathUtils.lerp(uniforms.uOpacity.value, targetOpacity, dt * 4.5);

    const desiredTint =
      atmosphere === 'marfil'
        ? marfilSnowTint
        : atmosphere === 'ocaso'
          ? ocasoSnowTint
          : solsticioSnowTint;
    uniforms.uTint.value.lerp(desiredTint, dt * 3.5);
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={SNOW_VERTEX_SHADER}
        fragmentShader={SNOW_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
