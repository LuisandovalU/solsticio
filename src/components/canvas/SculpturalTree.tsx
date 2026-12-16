import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  TREE_TIERS,
  createSculpturalTierGeometry,
  generateGoldenAngleOrnaments,
  type OrnamentAnchor,
} from '../../utils/treeMath';
import {
  getCeramicLatheTextures,
  getSmokedWalnutTextures,
} from '../../utils/proceduralTextures';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import type { TreeEdition } from '../../types/solsticio';
import { soundEngine } from '../../utils/soundEngine';
import { evaluateElasticSpring, getIntroElapsed } from '../../utils/introTimeline';

function attachPorcelainFresnel(warm: boolean) {
  return (shader: { fragmentShader: string }) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      warm
        ? `
          vec3 rimView = normalize(vViewPosition);
          float rim = pow(1.0 - saturate(abs(dot(normalize(normal), rimView))), 2.7);
          outgoingLight += vec3(0.97, 0.90, 0.76) * rim * 0.2;
          #include <opaque_fragment>
        `
        : `
          vec3 rimView = normalize(vViewPosition);
          float rim = pow(1.0 - saturate(abs(dot(normalize(normal), rimView))), 3.3);
          outgoingLight += vec3(0.62, 0.7, 0.82) * rim * 0.14;
          #include <opaque_fragment>
        `
    );
  };
}

const compileGresFresnel = attachPorcelainFresnel(true);
const compileObsidianFresnel = attachPorcelainFresnel(false);
const cacheGresProgram = () => 'porcelain-gres';
const cacheObsidianProgram = () => 'porcelain-obsidiana';

interface BaubleFinish {
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

const STANDARD_BAUBLE_FINISHES: BaubleFinish[] = [
  { color: '#e3c485', metalness: 0.95, roughness: 0.14, clearcoat: 0.45 }, // 24k Champagne Gold
  { color: '#b5593f', metalness: 0.08, roughness: 0.2, clearcoat: 0.94 }, // Kyoto Terracotta Enamel
  { color: '#5c1d24', metalness: 0.1, roughness: 0.16, clearcoat: 0.96 }, // Deep Bordeaux Lacquer
  { color: '#f5f1e8', metalness: 0.04, roughness: 0.18, clearcoat: 0.92 }, // Bone Bisque Porcelain
  { color: '#966846', metalness: 0.93, roughness: 0.18, clearcoat: 0.38 }, // Burnished Architectural Bronze
];

const OBSIDIANA_BAUBLE_FINISHES: BaubleFinish[] = [
  { color: '#f2ca74', metalness: 0.98, roughness: 0.1, clearcoat: 0.5 }, // 24k Mirror Gold
  { color: '#c47447', metalness: 0.95, roughness: 0.16, clearcoat: 0.4 }, // Burnished Copper
  { color: '#e6bc63', metalness: 0.97, roughness: 0.12, clearcoat: 0.45 }, // Warm Sovereign Gold
  { color: '#b36239', metalness: 0.94, roughness: 0.18, clearcoat: 0.35 }, // Rose Copper
  { color: '#f6d78e', metalness: 0.98, roughness: 0.09, clearcoat: 0.5 }, // Pale Champagne 24k
];

function createTurnedTrunkGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.35, 0.0),
    new THREE.Vector2(0.34, 0.12),
    new THREE.Vector2(0.28, 0.36),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.21, 1.5),
    new THREE.Vector2(0.17, 2.6),
    new THREE.Vector2(0.12, 3.6),
    new THREE.Vector2(0.06, 4.35),
    new THREE.Vector2(0.0, 4.45),
  ];
  const geom = new THREE.LatheGeometry(pts, 64);
  geom.computeVertexNormals();
  return geom;
}

function createBrassCollarGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.44, 0.025),
    new THREE.Vector2(0.39, 0.065),
    new THREE.Vector2(0.355, 0.11),
    new THREE.Vector2(0.33, 0.115),
  ];
  const geom = new THREE.LatheGeometry(pts, 72);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Custom Haute-Joaillerie Pendant 1: Elongated Murano Amphora Drop (normalized to radius 1)
 */
function createTeardropPendantGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 (bottom finial tip) -> 1 (top crown)
    const y = THREE.MathUtils.lerp(-1.42, 1.0, t);
    // Plump lower belly tapering to needle finial below & slender neck above
    const r = Math.sin(Math.pow(t, 0.68) * Math.PI) * 0.88 * (1.08 - t * 0.25);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const geom = new THREE.LatheGeometry(pts, 36);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Custom Haute-Joaillerie Pendant 2: Architectural Faceted Diamond Bicone Spindle
 */
function createDiamondSpindleGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -1.38),
    new THREE.Vector2(0.28, -0.82),
    new THREE.Vector2(0.92, -0.08),
    new THREE.Vector2(0.95, 0.0),
    new THREE.Vector2(0.88, 0.1),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.001, 1.0),
  ];
  // 12 radial facets for crisp jewelry-cut reflections
  const geom = new THREE.LatheGeometry(pts, 12);
  geom.computeVertexNormals();
  return geom;
}

// Haute-Galerie Smoked Celadon-Mineral Stoneware Gradient (distinct from generic pine green)
const gresBaseColor = new THREE.Color('#21362e');
const gresTopColor = new THREE.Color('#476659');

function TierMaterial({
  edition,
  tierIndex,
}: {
  edition: TreeEdition;
  tierIndex: number;
}) {
  const ceramicTex = useMemo(() => getCeramicLatheTextures(), []);

  const gresTierColor = useMemo(() => {
    const t = tierIndex / 7;
    return gresBaseColor.clone().lerp(gresTopColor, t);
  }, [tierIndex]);

  if (edition === 'cristal') {
    return (
      <meshPhysicalMaterial
        key="cristal"
        color="#dff2ea"
        transmission={0.88}
        thickness={1.2}
        ior={1.49}
        attenuationColor="#175e47"
        attenuationDistance={1.35}
        roughness={0.06}
        metalness={0.0}
        iridescence={0.28}
        iridescenceIOR={1.34}
        clearcoat={1.0}
        clearcoatRoughness={0.04}
        envMapIntensity={1.35}
      />
    );
  }

  if (edition === 'obsidiana') {
    return (
      <meshPhysicalMaterial
        key="obsidiana"
        customProgramCacheKey={cacheObsidianProgram}
        onBeforeCompile={compileObsidianFresnel}
        color="#15171b"
        roughness={0.42}
        metalness={0.12}
        clearcoat={0.24}
        clearcoatRoughness={0.38}
        sheen={0.22}
        sheenColor="#3a3832"
        bumpMap={ceramicTex.bumpMap}
        bumpScale={0.0045}
        roughnessMap={ceramicTex.roughnessMap}
      />
    );
  }

  // 'gres': Fluted Kyoto Celadon-Mineral Satin Stoneware with warm alabaster sheen
  return (
    <meshPhysicalMaterial
      key="gres"
      customProgramCacheKey={cacheGresProgram}
      onBeforeCompile={compileGresFresnel}
      color={gresTierColor}
      roughness={0.3}
      metalness={0.04}
      clearcoat={0.72}
      clearcoatRoughness={0.18}
      sheen={0.38}
      sheenRoughness={0.38}
      sheenColor="#b9cbbd"
      bumpMap={ceramicTex.bumpMap}
      bumpScale={0.0055}
      roughnessMap={ceramicTex.roughnessMap}
    />
  );
}

export function SculpturalTree() {
  const edition = useSolsticioStore((s) => s.edition);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);

  const trunkGroupRef = useRef<THREE.Group>(null);
  const tierGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const tierSlitMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const tierPluckEnergy = useRef<Float32Array>(new Float32Array(8));
  const baublePivotRefs = useRef<Map<number, THREE.Group>>(new Map());

  const walnutTex = useMemo(() => getSmokedWalnutTextures(), []);
  const trunkGeom = useMemo(() => createTurnedTrunkGeometry(), []);
  const collarGeom = useMemo(() => createBrassCollarGeometry(), []);
  const tierGeometries = useMemo(
    () => TREE_TIERS.map((spec) => createSculpturalTierGeometry(spec, 160)),
    []
  );

  // 3 Bespoke Haute-Joaillerie Pendant Geometries
  const sphereGeom = useMemo(() => new THREE.SphereGeometry(1, 32, 32), []);
  const teardropGeom = useMemo(() => createTeardropPendantGeometry(), []);
  const spindleGeom = useMemo(() => createDiamondSpindleGeometry(), []);

  // 30 Golden-Angle Couture Pendants grouped by their parent tier (0..6)
  const ornamentsByTier = useMemo(() => {
    const all = generateGoldenAngleOrnaments(30);
    const grouped: OrnamentAnchor[][] = Array.from({ length: 8 }, () => []);
    for (const item of all) {
      grouped[item.tierIndex].push(item);
    }
    return grouped;
  }, []);

  useLayoutEffect(() => {
    if (useSolsticioStore.getState().introComplete) return;
    tierGroupRefs.current.forEach((group) => group?.scale.setScalar(0.001));
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const clockT = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(clockT);
    const now = performance.now();
    const elapsed = shakeTimestamp > 0 ? (now - shakeTimestamp) / 1000 : 999;
    const sincePulse = pulseTimestamp > 0 ? (now - pulseTimestamp) / 1000 : 999;

    const shakeActive = elapsed < 3.8;
    const decay = shakeActive ? Math.exp(-1.8 * elapsed) : 0;

    if (trunkGroupRef.current) {
      if (shakeActive) {
        trunkGroupRef.current.rotation.z = Math.sin(elapsed * 14.5) * 0.034 * decay;
        trunkGroupRef.current.rotation.x = Math.cos(elapsed * 12.2) * 0.024 * decay;
      } else {
        trunkGroupRef.current.rotation.set(0, 0, 0);
      }
    }

    const baseSlitHdr =
      atmosphere === 'solsticio' ? 1.55 : atmosphere === 'ocaso' ? 1.25 : 0.85;

    for (let idx = 0; idx < 8; idx++) {
      const tierGroup = tierGroupRefs.current[idx];
      if (!tierGroup) continue;

      // Decay interactive harp-pluck energy when user sweeps cursor across tiers
      if (tierPluckEnergy.current[idx] > 0.001) {
        tierPluckEnergy.current[idx] = Math.max(
          0,
          tierPluckEnergy.current[idx] - dt * 1.9
        );
      }
      const pluck = tierPluckEnergy.current[idx];

      const pivotY = TREE_TIERS[idx].baseY;

      // 1. Surrealist weightless breathing wave
      const breathLift = Math.sin(clockT * 1.22 - idx * 0.54) * 0.018;
      const breathTwist = Math.sin(clockT * 0.38 + idx * 0.46) * 0.046;
      const breathTilt = Math.cos(clockT * 0.55 - idx * 0.35) * 0.0055;

      // 2. Edition Morph / Transformation Ripple + Interactive Musical Harp Pluck Lift
      let morphLift = pluck * 0.026;
      let morphSpin = pluck * 0.085;
      if (sincePulse < 1.8) {
        const waveFront = sincePulse * 6.2;
        const dist = Math.abs(idx - waveFront);
        const bell = Math.max(0, 1 - dist * 0.48);
        const pulseDecay = Math.exp(-1.1 * sincePulse);
        morphLift += bell * pulseDecay * 0.078;
        morphSpin += bell * pulseDecay * 0.24;
      }

      // 3. Coupled Damped Harmonic Shake + Musical Pluck Micro-Vibrato
      let shakeRotZ = Math.sin(clockT * 28.0) * 0.009 * pluck;
      let shakeRotX = 0;
      let shakeRotY = 0;
      if (shakeActive) {
        const lag = idx * 0.36;
        const tLag = Math.max(0, elapsed - idx * 0.022);
        const tierDecay = Math.exp(-1.8 * tLag);
        const ampScale = 1 + idx * 0.14;

        shakeRotZ += Math.sin(elapsed * 15.2 - lag) * 0.042 * ampScale * tierDecay;
        shakeRotX = Math.cos(elapsed * 13.4 - lag * 0.85) * 0.032 * ampScale * tierDecay;
        shakeRotY = Math.sin(elapsed * 18.0 - lag * 1.1) * 0.055 * ampScale * tierDecay;
      }

      const emerge = evaluateElasticSpring(sinceLoad, 0.05 + idx * 0.07, 0.78);
      tierGroup.scale.setScalar(Math.max(0.001, emerge));

      tierGroup.position.y = pivotY + breathLift + morphLift;
      tierGroup.rotation.set(
        breathTilt + shakeRotX,
        breathTwist + morphSpin + shakeRotY,
        breathTilt * 0.8 + shakeRotZ
      );

      // Glow intensity of the inter-tier recessed golden luminary ring
      const slitMat = tierSlitMatRefs.current[idx];
      if (slitMat) {
        const hdr = baseSlitHdr + pluck * 2.1 + decay * 0.9;
        slitMat.color.setRGB(1.0 * hdr, 0.81 * hdr, 0.44 * hdr);
      }
    }

    // 4. Jeweler's Pendulum Physics on all 30 Haute-Joaillerie Pendants
    baublePivotRefs.current.forEach((pivot, id) => {
      const swingAmp = 0.038 + decay * 0.28;
      const freq = 1.75 + (id % 5) * 0.22;
      pivot.rotation.z = Math.sin(clockT * freq + id * 1.37) * swingAmp;
      pivot.rotation.x = Math.cos(clockT * (freq * 0.86) + id * 0.91) * swingAmp * 0.75;
      pivot.rotation.y = clockT * 0.28 + id;
    });
  });

  const activeFinishes =
    edition === 'obsidiana' ? OBSIDIANA_BAUBLE_FINISHES : STANDARD_BAUBLE_FINISHES;

  const handleTierPluck = (idx: number) => {
    tierPluckEnergy.current[idx] = 1.0;
    soundEngine.playTierHarmonic(idx);
  };

  return (
    <group ref={trunkGroupRef}>
      {/* Brushed Brass Collar at Base (y = 0) */}
      <mesh geometry={collarGeom} castShadow receiveShadow>
        <meshStandardMaterial color="#d4b16a" metalness={0.92} roughness={0.24} />
      </mesh>

      {/* Turned Smoked Dark Walnut Trunk */}
      <mesh geometry={trunkGeom} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={walnutTex.map}
          roughnessMap={walnutTex.roughnessMap}
          bumpMap={walnutTex.bumpMap}
          bumpScale={0.012}
          roughness={0.58}
          clearcoat={0.24}
          clearcoatRoughness={0.45}
        />
      </mesh>

      {/* 8 Helical Plissé Sculptural Tiers + Recessed Light Slits + 30 Haute-Joaillerie Pendants */}
      {TREE_TIERS.map((spec, idx) => {
        const pivotY = spec.baseY;
        return (
          <group
            key={spec.index}
            position={[0, pivotY, 0]}
            ref={(el) => {
              tierGroupRefs.current[idx] = el;
            }}
          >
            <group position={[0, -pivotY, 0]}>
              <mesh
                geometry={tierGeometries[idx]}
                castShadow={edition !== 'cristal'}
                receiveShadow
                onPointerEnter={() => handleTierPluck(idx)}
              >
                <TierMaterial edition={edition} tierIndex={idx} />
              </mesh>

              {/* Recessed Inter-Tier Architectural Warm-Gold Luminary Slit */}
              <mesh
                position={[0, spec.baseY - spec.lipDrop * 0.42, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                raycast={() => null}
              >
                <torusGeometry args={[spec.bottomR * 0.46, 0.0085, 10, 64]} />
                <meshBasicMaterial
                  ref={(el) => {
                    tierSlitMatRefs.current[idx] = el;
                  }}
                  color={[1.5, 1.2, 0.66]}
                  toneMapped={false}
                />
              </mesh>

              {/* Fine Brushed 24k Rim Accent in Obsidiana & Gres */}
              {edition !== 'cristal' && (
                <mesh
                  position={[0, spec.baseY - spec.lipDrop * 0.34, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  raycast={() => null}
                >
                  <torusGeometry
                    args={[
                      spec.bottomR - 0.026,
                      edition === 'obsidiana' ? 0.0065 : 0.0036,
                      12,
                      120,
                    ]}
                  />
                  <meshStandardMaterial
                    color={edition === 'obsidiana' ? '#eac16c' : '#d6b472'}
                    metalness={0.96}
                    roughness={0.16}
                  />
                </mesh>
              )}

              {/* 30 Bespoke Couture Pendants (Amphora Drops, Faceted Spindles & Ringed Astral Pearls) */}
              {ornamentsByTier[idx].map((b) => {
                const finish = activeFinishes[b.finishIndex % activeFinishes.length];
                const wireLen = Math.max(0.02, b.capY - (b.position[1] + b.radius));
                const localDropY = b.position[1] - b.capY;
                const silhouetteType = b.id % 3; // 0: Amphora Teardrop, 1: Faceted Diamond Spindle, 2: Astral Ringed Pearl
                const pendantGeom =
                  silhouetteType === 0
                    ? teardropGeom
                    : silhouetteType === 1
                      ? spindleGeom
                      : sphereGeom;

                return (
                  <group
                    key={b.id}
                    position={[b.position[0], b.capY, b.position[2]]}
                    ref={(el) => {
                      if (el) baublePivotRefs.current.set(b.id, el);
                      else baublePivotRefs.current.delete(b.id);
                    }}
                  >
                    {/* Fine Brass Jeweler's Suspension Chain/Wire */}
                    <mesh position={[0, localDropY + b.radius + wireLen * 0.5, 0]}>
                      <cylinderGeometry args={[0.0025, 0.0025, wireLen, 8]} />
                      <meshStandardMaterial color="#d8b773" metalness={0.94} roughness={0.22} />
                    </mesh>

                    {/* Brushed Brass Filigree Crown Cap */}
                    <mesh position={[0, localDropY + b.radius * 0.96, 0]}>
                      <cylinderGeometry args={[b.radius * 0.2, b.radius * 0.28, 0.018, 16]} />
                      <meshStandardMaterial color="#dfbd78" metalness={0.95} roughness={0.18} />
                    </mesh>

                    {/* Bespoke Couture Pendant Body */}
                    <mesh
                      geometry={pendantGeom}
                      position={[0, localDropY, 0]}
                      scale={b.radius}
                      castShadow
                      receiveShadow
                    >
                      <meshPhysicalMaterial
                        color={finish.color}
                        metalness={finish.metalness}
                        roughness={finish.roughness}
                        clearcoat={finish.clearcoat}
                        clearcoatRoughness={0.1}
                        envMapIntensity={1.4}
                      />
                    </mesh>

                    {/* Miniature Tilted 24k Gold Equatorial Ring on Astral Pearls */}
                    {silhouetteType === 2 && (
                      <mesh
                        position={[0, localDropY, 0]}
                        rotation={[1.15, 0.3, 0]}
                        raycast={() => null}
                      >
                        <torusGeometry args={[b.radius * 1.24, 0.0022, 8, 36]} />
                        <meshStandardMaterial
                          color="#e8c478"
                          metalness={0.96}
                          roughness={0.14}
                        />
                      </mesh>
                    )}
                  </group>
                );
              })}
            </group>
          </group>
        );
      })}
    </group>
  );
}
