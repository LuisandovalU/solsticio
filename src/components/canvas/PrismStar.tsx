import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';
import { STAR_CENTER_Y } from '../../utils/treeMath';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import type { TreeTopperType } from '../../types/solsticio';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

/**
 * 1. ESTRELLA: 20-facet Polyhedral Origami Star BufferGeometry
 */
function createOrigamiStarGeometry(
  outerRadius = 0.285,
  innerRadius = 0.122,
  depth = 0.105
): THREE.BufferGeometry {
  const positions: number[] = [];
  const frontApex = new THREE.Vector3(0, 0, depth);
  const backApex = new THREE.Vector3(0, 0, -depth);

  const ringPoints: THREE.Vector3[] = [];
  const totalRing = 10;

  for (let i = 0; i < totalRing; i++) {
    const angle = Math.PI * 0.5 + (i / totalRing) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const r = isOuter ? outerRadius : innerRadius;
    const zWave = isOuter ? 0.012 : -0.012;
    ringPoints.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, zWave));
  }

  for (let i = 0; i < totalRing; i++) {
    const curr = ringPoints[i];
    const next = ringPoints[(i + 1) % totalRing];

    positions.push(
      frontApex.x,
      frontApex.y,
      frontApex.z,
      curr.x,
      curr.y,
      curr.z,
      next.x,
      next.y,
      next.z
    );
    positions.push(
      backApex.x,
      backApex.y,
      backApex.z,
      next.x,
      next.y,
      next.z,
      curr.x,
      curr.y,
      curr.z
    );
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * 2. LUNA: Sculptural Beveled 3D Crescent Moon
 */
function createCrescentMoonGeometry(): THREE.BufferGeometry {
  const R = 0.255;
  const r = 0.218;
  const d = 0.112;
  const ix = (R * R - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0.0001, R * R - ix * ix));
  const alpha = Math.atan2(iy, ix);
  const beta = Math.atan2(iy, ix - d);

  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, alpha, Math.PI * 2 - alpha, false);
  shape.absarc(d, 0, r, Math.PI * 2 - beta, beta, true);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 36,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * 3. ROMBO: Elongated Faceted Jewel Diamond Finial
 */
function createDiamondRomboGeometry(): THREE.BufferGeometry {
  const geom = new THREE.OctahedronGeometry(0.245, 0);
  geom.scale(0.76, 1.24, 0.76);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 4. CORAZÓN: Sculptural Beveled Crystal Heart
 */
function createCrystalHeartGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.bezierCurveTo(0.04, -0.18, 0.24, -0.04, 0.24, 0.09);
  s.bezierCurveTo(0.24, 0.2, 0.14, 0.25, 0.06, 0.22);
  s.bezierCurveTo(0.02, 0.205, 0.005, 0.175, 0, 0.155);
  s.bezierCurveTo(-0.005, 0.175, -0.02, 0.205, -0.06, 0.22);
  s.bezierCurveTo(-0.14, 0.25, -0.24, 0.2, -0.24, 0.09);
  s.bezierCurveTo(-0.24, -0.04, -0.04, -0.18, 0, -0.22);

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * 5. FLOR: 6-Petal Winter Solstice Crystal Rosette
 */
function createCrystalFlowerGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 144;
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const petal = Math.pow(Math.abs(Math.cos(3 * theta)), 0.72);
    const rad = 0.115 + 0.135 * petal;
    const x = Math.cos(theta) * rad;
    const y = Math.sin(theta) * rad;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.058,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 4,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function PrismStar() {
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const topper: TreeTopperType = useSolsticioStore((s) => s.topper);

  const topperGeometries = useMemo(
    () => ({
      estrella: createOrigamiStarGeometry(0.285, 0.122, 0.105),
      luna: createCrescentMoonGeometry(),
      rombo: createDiamondRomboGeometry(),
      corazon: createCrystalHeartGeometry(),
      flor: createCrystalFlowerGeometry(),
    }),
    []
  );

  const activeGeom = topperGeometries[topper] ?? topperGeometries.estrella;

  const starRef = useRef<THREE.Mesh>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const apexLightRef = useRef<THREE.PointLight>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const sinceLoad = getIntroElapsed(state.clock.getElapsedTime());
    const now = performance.now();
    const sinceShake = shakeTimestamp > 0 ? (now - shakeTimestamp) / 1000 : 999;
    const sincePulse = pulseTimestamp > 0 ? (now - pulseTimestamp) / 1000 : 999;

    const starIgnited = smoothstep(1.38, 1.62, sinceLoad);
    const flareWindow = (sinceLoad - 1.38) / 0.56;
    const introIgnitionFlare =
      flareWindow > 0 && flareWindow < 1 ? Math.sin(flareWindow * Math.PI) * 3.2 : 0;

    const burst =
      introIgnitionFlare * 1.15 +
      (sinceShake < 2.5 ? Math.exp(-1.5 * sinceShake) * 5.2 : 0) +
      (sincePulse < 1.8 ? Math.exp(-2.1 * sincePulse) * 2.8 : 0);

    const speedMult = 0.35 + 0.65 * starIgnited + burst;

    if (starRef.current) {
      starRef.current.rotation.y += dt * 0.42 * speedMult;
    }

    if (outerRingRef.current) {
      outerRingRef.current.rotation.y -= dt * 0.65 * speedMult;
      outerRingRef.current.rotation.x += dt * 0.38 * speedMult;
    }

    if (innerRingRef.current) {
      innerRingRef.current.rotation.z += dt * 0.78 * speedMult;
      innerRingRef.current.rotation.y += dt * 0.52 * speedMult;
    }

    if (coreMeshRef.current) {
      const coreScale = 0.028 * (0.45 + 0.55 * starIgnited + introIgnitionFlare * 0.14);
      coreMeshRef.current.scale.setScalar(coreScale);
    }

    if (coreMatRef.current) {
      const baseHdr = atmosphere === 'solsticio' ? 0.78 : atmosphere === 'ocaso' ? 0.72 : 0.64;
      const hdrGain =
        0.08 +
        starIgnited * baseHdr +
        introIgnitionFlare * 0.95 +
        (burst - introIgnitionFlare * 1.15) * 0.65;
      coreMatRef.current.color.setRGB(1.0 * hdrGain, 0.82 * hdrGain, 0.46 * hdrGain);
    }

    if (apexLightRef.current) {
      const steadyLight = atmosphere === 'solsticio' ? 0.28 : 0.22;
      apexLightRef.current.intensity = starIgnited * steadyLight + introIgnitionFlare * 1.1;
    }
  });

  return (
    <group position={[0, STAR_CENTER_Y, 0]}>
      {/* Fine Brushed Brass Apex Finial Stem connecting Tree Tip (4.76) to Topper Base */}
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.009, 0.018, 0.24, 16]} />
        <meshStandardMaterial color="#d8b670" metalness={0.94} roughness={0.2} />
      </mesh>

      <Float speed={1.8} rotationIntensity={0.14} floatIntensity={0.16} floatingRange={[-0.03, 0.04]}>
        {/* Sculptural Optical Crystal Topper (Estrella / Luna / Rombo / Corazón / Flor) */}
        <mesh ref={starRef} geometry={activeGeom}>
          <meshPhysicalMaterial
            color="#f4e4c4"
            metalness={0.08}
            roughness={0.16}
            transmission={0.42}
            thickness={0.28}
            ior={1.42}
            clearcoat={0.55}
            clearcoatRoughness={0.18}
            emissive="#c9a15a"
            emissiveIntensity={0.18}
          />
        </mesh>

        {/* Internal Emissive HDR Core */}
        <mesh ref={coreMeshRef} scale={0.032} position={[topper === 'luna' ? -0.05 : 0, 0, 0]}>
          <octahedronGeometry args={[1, 1]} />
          <meshBasicMaterial ref={coreMatRef} color={[0.08, 0.06, 0.04]} toneMapped={false} />
        </mesh>

        {/* Counter-Rotating Gyroscopic Brass Orbital Rings */}
        <mesh ref={outerRingRef} rotation={[0.45, 0.2, 0]}>
          <torusGeometry args={[0.365, 0.0052, 12, 96]} />
          <meshStandardMaterial color="#e0be77" metalness={0.96} roughness={0.16} />
        </mesh>

        <mesh ref={innerRingRef} rotation={[-0.55, 0, 0.35]}>
          <torusGeometry args={[0.325, 0.0042, 12, 96]} />
          <meshStandardMaterial color="#cfa85e" metalness={0.95} roughness={0.2} />
        </mesh>

        {/* Subtle Apex Crown Warm Point Light */}
        <pointLight
          ref={apexLightRef}
          intensity={0}
          distance={3.6}
          decay={1.8}
          color="#ffd896"
        />
      </Float>
    </group>
  );
}
