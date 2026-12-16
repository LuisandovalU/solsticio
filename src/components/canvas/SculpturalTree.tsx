import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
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
import {
  TREE_GLAZE_PALETTE,
  type TreeEdition,
  type TreeOrnamentsStyle,
} from '../../types/solsticio';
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

const CRISTAL_BAUBLE_FINISHES: BaubleFinish[] = [
  { color: '#c41e28', metalness: 0.82, roughness: 0.12, clearcoat: 1.0 }, // Rojo Carmesí Espejo Navideño
  { color: '#ecc872', metalness: 0.96, roughness: 0.11, clearcoat: 0.72 }, // Oro Champán 24k
  { color: '#176647', metalness: 0.78, roughness: 0.13, clearcoat: 1.0 }, // Verde Pino Esmeralda
  { color: '#f6f2e9', metalness: 0.16, roughness: 0.14, clearcoat: 1.0 }, // Perla Marfil Invernal
  { color: '#8f1722', metalness: 0.38, roughness: 0.12, clearcoat: 1.0 }, // Laca Rubí Profundo
  { color: '#dce0e8', metalness: 0.94, roughness: 0.11, clearcoat: 0.68 }, // Plata Espejo Helada
];

const ANTIGUAS_BAUBLE_FINISHES: BaubleFinish[] = [
  { color: '#f2ca74', metalness: 0.98, roughness: 0.11, clearcoat: 0.55 }, // Oro 24k Espejo
  { color: '#c47447', metalness: 0.95, roughness: 0.16, clearcoat: 0.45 }, // Cobre Bruñido
  { color: '#d49b4b', metalness: 0.96, roughness: 0.14, clearcoat: 0.5 }, // Bronce Imperial
  { color: '#9e5834', metalness: 0.92, roughness: 0.2, clearcoat: 0.4 }, // Cobre Rosa Antiguo
  { color: '#f6d78e', metalness: 0.97, roughness: 0.1, clearcoat: 0.55 }, // Champán Pálido
  { color: '#8c6b3f', metalness: 0.93, roughness: 0.22, clearcoat: 0.35 }, // Latón Ahumado
];

const CERAMICA_BAUBLE_FINISHES: BaubleFinish[] = [
  { color: '#f2ece1', metalness: 0.02, roughness: 0.56, clearcoat: 0.14 }, // Porcelana Bisque Mate
  { color: '#b86449', metalness: 0.03, roughness: 0.52, clearcoat: 0.18 }, // Arcilla Terracota
  { color: '#5b7566', metalness: 0.03, roughness: 0.5, clearcoat: 0.18 }, // Gres Salvia
  { color: '#d8c5a5', metalness: 0.03, roughness: 0.54, clearcoat: 0.15 }, // Arena Tostada
  { color: '#9e6b6e', metalness: 0.03, roughness: 0.52, clearcoat: 0.18 }, // Rosa Ceniza Mate
  { color: '#374859', metalness: 0.04, roughness: 0.5, clearcoat: 0.2 }, // Azul Pizarra Mate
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


function TierMaterial({
  edition,
  tierIndex,
  glazeColor,
}: {
  edition: TreeEdition;
  tierIndex: number;
  glazeColor: string;
}) {
  const ceramicTex = useMemo(() => getCeramicLatheTextures(), []);

  const { tierColor, attenuationHex } = useMemo(() => {
    const preset =
      TREE_GLAZE_PALETTE.find((p) => p.baseHex.toLowerCase() === glazeColor.toLowerCase()) ??
      null;
    const base = new THREE.Color(preset ? preset.baseHex : glazeColor);
    const top = preset
      ? new THREE.Color(preset.topHex)
      : base.clone().offsetHSL(0, -0.03, 0.14);
    const t = tierIndex / 7;
    return {
      tierColor: base.clone().lerp(top, t),
      attenuationHex: '#' + top.getHexString(),
    };
  }, [glazeColor, tierIndex]);

  if (edition === 'cristal') {
    return (
      <meshPhysicalMaterial
        key="cristal"
        color="#eef7f4"
        transmission={0.88}
        thickness={1.2}
        ior={1.49}
        attenuationColor={attenuationHex}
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

  // 'gres': Fluted Ceramic Glaze customized by user's selected `glazeColor`
  return (
    <meshPhysicalMaterial
      key="gres"
      customProgramCacheKey={cacheGresProgram}
      onBeforeCompile={compileGresFresnel}
      color={tierColor}
      roughness={0.29}
      metalness={0.04}
      clearcoat={0.74}
      clearcoatRoughness={0.17}
      sheen={0.35}
      sheenRoughness={0.38}
      sheenColor="#d8d4c8"
      bumpMap={ceramicTex.bumpMap}
      bumpScale={0.0055}
      roughnessMap={ceramicTex.roughnessMap}
    />
  );
}

export function SculpturalTree() {
  const edition = useSolsticioStore((s) => s.edition);
  const glazeColor = useSolsticioStore((s) => s.glazeColor);
  const ornamentsStyle: TreeOrnamentsStyle = useSolsticioStore((s) => s.ornamentsStyle);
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

  // Classic Spherical Christmas Bauble + Delicate Blown-Glass Drop Geometries
  const sphereGeom = useMemo(() => new THREE.SphereGeometry(1, 36, 36), []);
  const teardropGeom = useMemo(() => createTeardropPendantGeometry(), []);

  // Shared across all 48 baubles (instead of one declarative geometry/material
  // per bauble): unit cylinder scaled per-thread, unit cap scaled per-radius.
  // Final dimensions are identical to the previous per-bauble args.
  const threadGeom = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 8), []);
  const capGeom = useMemo(() => new THREE.CylinderGeometry(0.22, 0.27, 0.02, 14), []);
  const threadMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#e0be77', metalness: 0.95, roughness: 0.2 }),
    [],
  );
  const capMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#e4c27a', metalness: 0.96, roughness: 0.17 }),
    [],
  );
  const loopMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ebd08e', metalness: 0.96, roughness: 0.16 }),
    [],
  );

  // 48 Golden-Angle Christmas Baubles (Esferas Navideñas) grouped by their parent tier (0..6)
  const ornamentsByTier = useMemo(() => {
    const all = generateGoldenAngleOrnaments(48);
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
    ornamentsStyle === 'antiguas' || edition === 'obsidiana'
      ? ANTIGUAS_BAUBLE_FINISHES
      : ornamentsStyle === 'ceramica'
        ? CERAMICA_BAUBLE_FINISHES
        : CRISTAL_BAUBLE_FINISHES;

  // One shared physical material per finish (6) instead of 48 instances.
  const baubleMaterials = useMemo(
    () =>
      activeFinishes.map(
        (finish) =>
          new THREE.MeshPhysicalMaterial({
            color: finish.color,
            metalness: finish.metalness,
            roughness: finish.roughness,
            clearcoat: finish.clearcoat,
            clearcoatRoughness: 0.07,
            envMapIntensity: 1.55,
          }),
      ),
    [activeFinishes],
  );

  // Free GPU buffers for every geometry/material created outside JSX (R3F
  // auto-disposes the declarative ones). Procedural textures are module-level
  // cached singletons shared across mounts, so they are intentionally kept.
  useEffect(
    () => () => {
      trunkGeom.dispose();
      collarGeom.dispose();
      tierGeometries.forEach((geom) => geom.dispose());
      sphereGeom.dispose();
      teardropGeom.dispose();
      threadGeom.dispose();
      capGeom.dispose();
      threadMaterial.dispose();
      capMaterial.dispose();
      loopMaterial.dispose();
      baubleMaterials.forEach((material) => material.dispose());
    },
    [
      trunkGeom,
      collarGeom,
      tierGeometries,
      sphereGeom,
      teardropGeom,
      threadGeom,
      capGeom,
      threadMaterial,
      capMaterial,
      loopMaterial,
      baubleMaterials,
    ],
  );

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
                <TierMaterial edition={edition} tierIndex={idx} glazeColor={glazeColor} />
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

              {/* 48 Classic Glossy / Antique / Ceramic Spherical Christmas Baubles */}
              {ornamentsStyle !== 'sin' &&
                ornamentsByTier[idx].map((b) => {
                const wireLen = Math.max(0.018, b.capY - (b.position[1] + b.radius));
                const localDropY = b.position[1] - b.capY;
                const isDropAccent = b.id % 7 === 6;
                const pendantGeom = isDropAccent ? teardropGeom : sphereGeom;

                return (
                  <group
                    key={b.id}
                    position={[b.position[0], b.capY, b.position[2]]}
                    ref={(el) => {
                      if (el) baublePivotRefs.current.set(b.id, el);
                      else baublePivotRefs.current.delete(b.id);
                    }}
                  >
                    {/* Fine Gold Ornament Hanger Thread (shared unit cylinder) */}
                    <mesh
                      geometry={threadGeom}
                      material={threadMaterial}
                      position={[0, localDropY + b.radius + wireLen * 0.5, 0]}
                      scale={[0.0024, wireLen, 0.0024]}
                    />

                    {/* Classic Scalloped Brass Christmas Bauble Cap (shared unit cap) + Wire Loop */}
                    <mesh
                      geometry={capGeom}
                      material={capMaterial}
                      position={[0, localDropY + b.radius * 0.97, 0]}
                      scale={[b.radius, 1, b.radius]}
                    />
                    <mesh
                      material={loopMaterial}
                      position={[0, localDropY + b.radius * 0.97 + 0.013, 0]}
                      raycast={() => null}
                    >
                      <torusGeometry args={[b.radius * 0.11, 0.0022, 8, 18]} />
                    </mesh>

                    {/* Glossy Spherical Christmas Bauble Body (shared finish material) */}
                    <mesh
                      geometry={pendantGeom}
                      material={baubleMaterials[b.finishIndex % baubleMaterials.length]}
                      position={[0, localDropY, 0]}
                      scale={b.radius}
                      castShadow
                      receiveShadow
                    />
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
