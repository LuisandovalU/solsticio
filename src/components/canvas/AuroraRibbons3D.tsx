import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const RIBBON_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;

  varying vec2 vUv;
  varying float vWave;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Flowing celestial silk undulation in 3D space
    float waveA = sin(uv.x * 7.5 + uTime * 0.42 + uSeed) * 0.55;
    float waveB = cos(uv.x * 13.0 - uTime * 0.28 + uSeed * 2.1) * 0.28;
    float verticalBillow = sin(uv.x * 5.0 + uTime * 0.35) * 0.22 * uv.y;

    pos.z += (waveA + waveB) * (0.45 + 0.55 * uv.y);
    pos.x += cos(uv.x * 4.2 + uTime * 0.31 + uSeed) * 0.35 * uv.y;
    pos.y += verticalBillow;

    vWave = waveA + waveB;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  uniform vec3 uColorLow;
  uniform vec3 uColorHigh;

  varying vec2 vUv;
  varying float vWave;

  void main() {
    // Horizontal & vertical silk feathering
    float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
    float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.32, vUv.y);

    // Fine vertical borealis ray striations
    float rays = 0.55 + 0.45 * sin(vUv.x * 46.0 + vWave * 3.2 - uTime * 0.65 + uSeed);
    float secondaryRays = 0.6 + 0.4 * cos(vUv.x * 82.0 - uTime * 0.9 + uSeed * 3.0);
    float rayCurtain = pow(rays * secondaryRays, 1.65);

    vec3 col = mix(uColorLow, uColorHigh, smoothstep(0.12, 0.88, vUv.y + vWave * 0.15));
    float alpha = edgeX * edgeY * rayCurtain * uOpacity;

    gl_FragColor = vec4(col * 1.35, alpha);
  }
`;

/**
 * Curved 3D Volumetric Silk Aurora Curtains floating in parallax space behind the sculpture.
 * Gives true stereoscopic 3D depth to the night/twilight sky when the camera dollies & orbits.
 */
function createCurvedRibbonGeometry(
  radius: number,
  arcAngle: number,
  height: number,
  segX = 96,
  segY = 16
): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const theta = (u - 0.5) * arcAngle;
    const x = Math.sin(theta) * radius;
    const z = -Math.cos(theta) * radius;
    const y = (v - 0.5) * height;
    pos.setXYZ(i, x, y, z);
  }

  // No computeVertexNormals: the custom shaderMaterial never reads normals.
  return geom;
}

export function AuroraRibbons3D() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);

  const groupRef = useRef<THREE.Group>(null);

  const ribbonGeomA = useMemo(() => createCurvedRibbonGeometry(13.5, 1.85, 4.2), []);
  const ribbonGeomB = useMemo(() => createCurvedRibbonGeometry(16.2, 2.15, 4.8), []);

  // Layer assignment only needs to run once after mount (the ribbons are
  // static children), not on every render.
  useEffect(() => {
    groupRef.current?.traverse((obj) => {
      obj.layers.set(1);
    });
    return () => {
      ribbonGeomA.dispose();
      ribbonGeomB.dispose();
    };
  }, [ribbonGeomA, ribbonGeomB]);

  const uniformsA = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSeed: { value: 1.37 },
      uColorLow: { value: new THREE.Color('#0fd48f') },
      uColorHigh: { value: new THREE.Color('#f7d07a') },
    }),
    []
  );

  const uniformsB = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSeed: { value: 4.82 },
      uColorLow: { value: new THREE.Color('#189e8c') },
      uColorHigh: { value: new THREE.Color('#ffbe73') },
    }),
    []
  );

  const solsticioLow = useMemo(() => new THREE.Color('#10cf8b'), []);
  const solsticioHigh = useMemo(() => new THREE.Color('#f7d27e'), []);
  const ocasoLow = useMemo(() => new THREE.Color('#d96846'), []);
  const ocasoHigh = useMemo(() => new THREE.Color('#f4c48b'), []);
  const obsidianaLow = useMemo(() => new THREE.Color('#d98738'), []);
  const obsidianaHigh = useMemo(() => new THREE.Color('#ffe094'), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(elapsed);
    const introFade = smoothstep(0.3, 1.7, sinceLoad);

    uniformsA.uTime.value = elapsed;
    uniformsB.uTime.value = elapsed * 0.88;

    const targetOpacity =
      atmosphere === 'solsticio'
        ? 0.36
        : atmosphere === 'ocaso'
          ? 0.22
          : 0.0;

    uniformsA.uOpacity.value = THREE.MathUtils.lerp(
      uniformsA.uOpacity.value,
      targetOpacity * introFade,
      dt * 2.8
    );
    uniformsB.uOpacity.value = THREE.MathUtils.lerp(
      uniformsB.uOpacity.value,
      targetOpacity * 0.72 * introFade,
      dt * 2.8
    );

    const lowTarget =
      atmosphere === 'ocaso'
        ? ocasoLow
        : edition === 'obsidiana'
          ? obsidianaLow
          : solsticioLow;
    const highTarget =
      atmosphere === 'ocaso'
        ? ocasoHigh
        : edition === 'obsidiana'
          ? obsidianaHigh
          : solsticioHigh;

    uniformsA.uColorLow.value.lerp(lowTarget, dt * 2.5);
    uniformsA.uColorHigh.value.lerp(highTarget, dt * 2.5);
    uniformsB.uColorLow.value.lerp(highTarget, dt * 2.5);
    uniformsB.uColorHigh.value.lerp(lowTarget, dt * 2.5);
  });

  return (
    <group ref={groupRef}>
      <mesh
        geometry={ribbonGeomA}
        position={[-0.8, 6.3, 0]}
        rotation={[0.14, 0.22, -0.06]}
        raycast={() => null}
      >
        <shaderMaterial
          vertexShader={RIBBON_VERTEX_SHADER}
          fragmentShader={RIBBON_FRAGMENT_SHADER}
          uniforms={uniformsA}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh
        geometry={ribbonGeomB}
        position={[1.2, 7.4, -1.2]}
        rotation={[0.08, -0.28, 0.05]}
        raycast={() => null}
      >
        <shaderMaterial
          vertexShader={RIBBON_VERTEX_SHADER}
          fragmentShader={RIBBON_FRAGMENT_SHADER}
          uniforms={uniformsB}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
