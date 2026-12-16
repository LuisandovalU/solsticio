import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, MeshTransmissionMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { STAR_CENTER_Y } from '../../utils/treeMath';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

/**
 * Custom 20-facet Polyhedral Origami Star BufferGeometry:
 * 5 outer tips + 5 inner valleys forming 10 front triangular facets and 10 back triangular facets
 * with crisp, flat outward normals for authentic prismatic refraction.
 */
function createOrigamiStarGeometry(
  outerRadius = 0.29,
  innerRadius = 0.125,
  depth = 0.105
): THREE.BufferGeometry {
  const positions: number[] = [];

  const frontApex = new THREE.Vector3(0, 0, depth);
  const backApex = new THREE.Vector3(0, 0, -depth);

  const ringPoints: THREE.Vector3[] = [];
  const totalRing = 10;

  for (let i = 0; i < totalRing; i++) {
    // Start top point straight up at +Y (PI / 2)
    const angle = Math.PI * 0.5 + (i / totalRing) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const r = isOuter ? outerRadius : innerRadius;
    const zWave = isOuter ? 0.012 : -0.012;
    ringPoints.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, zWave));
  }

  // Push 10 crisp front facets + 10 crisp back facets (20 total facets, non-indexed for sharp normals)
  for (let i = 0; i < totalRing; i++) {
    const curr = ringPoints[i];
    const next = ringPoints[(i + 1) % totalRing];

    // Front facet (CCW facing +Z)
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

    // Back facet (CCW facing -Z)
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

export function PrismStar() {
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);

  const starGeom = useMemo(() => createOrigamiStarGeometry(0.285, 0.122, 0.105), []);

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

    // Apex Star Ignition at t = 1.40s -> 1.80s right as the golden wave crests bulb 59
    const starIgnited = smoothstep(1.38, 1.62, sinceLoad);
    const flareWindow = (sinceLoad - 1.38) / 0.56;
    const introIgnitionFlare =
      flareWindow > 0 && flareWindow < 1
        ? Math.sin(flareWindow * Math.PI) * 3.2
        : 0;

    const burst =
      introIgnitionFlare * 1.15 +
      (sinceShake < 2.5 ? Math.exp(-1.5 * sinceShake) * 5.2 : 0) +
      (sincePulse < 1.8 ? Math.exp(-2.1 * sincePulse) * 2.8 : 0);

    const speedMult = (0.35 + 0.65 * starIgnited) + burst;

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
      const coreScale = 0.072 * (0.45 + 0.55 * starIgnited + introIgnitionFlare * 0.14);
      coreMeshRef.current.scale.setScalar(coreScale);
    }

    if (coreMatRef.current) {
      const baseHdr = atmosphere === 'solsticio' ? 3.2 : atmosphere === 'ocaso' ? 2.6 : 1.9;
      // Remains unlit crystal (~0.08) until t=1.38s when the ascending golden wave ignites it
      const hdrGain = 0.08 + starIgnited * baseHdr + introIgnitionFlare * 0.95 + (burst - introIgnitionFlare * 1.15) * 0.65;
      coreMatRef.current.color.setRGB(1.0 * hdrGain, 0.82 * hdrGain, 0.46 * hdrGain);
    }

    if (apexLightRef.current) {
      const steadyLight = atmosphere === 'solsticio' ? 2.1 : 0.9;
      apexLightRef.current.intensity = starIgnited * steadyLight + introIgnitionFlare * 1.1;
    }
  });

  return (
    <group position={[0, STAR_CENTER_Y, 0]}>
      {/* Fine Brushed Brass Apex Finial Stem connecting Tree Tip (4.76) to Star Base */}
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.009, 0.018, 0.24, 16]} />
        <meshStandardMaterial color="#d8b670" metalness={0.94} roughness={0.2} />
      </mesh>

      <Float speed={1.8} rotationIntensity={0.14} floatIntensity={0.16} floatingRange={[-0.03, 0.04]}>
        {/* 20-Facet Origami Optical Prism Star with Chromatic Aberration */}
        <mesh ref={starRef} geometry={starGeom}>
          <MeshTransmissionMaterial
            backside
            samples={6}
            resolution={256}
            transmission={0.97}
            roughness={0.05}
            thickness={0.44}
            ior={1.54}
            chromaticAberration={0.065}
            anisotropy={0.18}
            clearcoat={1}
            clearcoatRoughness={0.05}
            color="#fffaf0"
          />
        </mesh>

        {/* Internal Emissive HDR Core (Ignites when the 60-bulb golden wave reaches the apex) */}
        <mesh ref={coreMeshRef} scale={0.032}>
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
