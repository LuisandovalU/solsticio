import { useMemo } from 'react';
import { ContactShadows } from '@react-three/drei';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { getTerrazzoTextures } from '../../utils/proceduralTextures';
import {
  PEDESTAL_RADIUS,
  PEDESTAL_THICKNESS,
  PEDESTAL_WALL_HEIGHT,
  PEDESTAL_WALL_RADIUS,
  TRUNK_COLLIDER_RADIUS,
} from '../../utils/treeMath';
import { useSolsticioStore } from '../../store/useSolsticioStore';

/**
 * Builds the turned Terrazzo Slab LatheGeometry (112 radial segments, radius 2.55, thickness 0.34)
 * with top planar surface strictly at y = 0.000, soft upper chamfer, and applies planar UV mapping
 * on the top surface so the 1024x1024 terrazzo aggregate never stretches radially.
 */
function createPlanarMappedTerrazzoGeometry(): THREE.LatheGeometry {
  const r = PEDESTAL_RADIUS; // 2.55
  const h = PEDESTAL_THICKNESS; // 0.34
  const chamfer = 0.036;

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -h),
    new THREE.Vector2(r - 0.04, -h),
    new THREE.Vector2(r, -h + 0.025),
    new THREE.Vector2(r, -0.11), // Brass inlay waist groove just below
    new THREE.Vector2(r - 0.008, -0.102),
    new THREE.Vector2(r - 0.008, -0.088),
    new THREE.Vector2(r, -0.08),
    new THREE.Vector2(r, -chamfer),
  ];

  // Smooth rounded top chamfer landing precisely at y = 0.000
  const chamferSteps = 8;
  for (let i = 1; i <= chamferSteps; i++) {
    const a = (i / chamferSteps) * (Math.PI * 0.5);
    const px = r - chamfer + Math.cos(a) * chamfer;
    const py = -chamfer + Math.sin(a) * chamfer;
    profile.push(new THREE.Vector2(px, Math.min(0, py)));
  }

  // Exact planar top surface at y = 0.000
  profile.push(new THREE.Vector2(r - chamfer, 0.0));
  profile.push(new THREE.Vector2(r * 0.55, 0.0));
  profile.push(new THREE.Vector2(0.0, 0.0));

  const geom = new THREE.LatheGeometry(profile, 112);
  geom.computeVertexNormals();

  // Apply distortion-free planar UV projection across top face & cylindrical wrap along rim
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  const uvScale = 0.44; // Crisp mineral chip scale across 5.1m diameter slab

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);

    if (ny > 0.55 || y > -0.015) {
      // Top planar projection (zero radial pinch at center)
      uv.setXY(i, x * uvScale + 0.5, z * uvScale + 0.5);
    } else {
      // Seamless cylindrical projection along outer vertical edge
      const angle = Math.atan2(z, x);
      const arc = angle * r;
      uv.setXY(i, arc * uvScale, (y + h) * uvScale * 1.4);
    }
  }

  uv.needsUpdate = true;
  return geom;
}

export function TerrazzoPedestal() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const textures = useMemo(() => getTerrazzoTextures(), []);
  const slabGeometry = useMemo(() => createPlanarMappedTerrazzoGeometry(), []);
  const normalScale = useMemo(() => new THREE.Vector2(0.46, 0.46), []);

  // 16 invisible perimeter retention walls at r = 2.40 (height = 0.95)
  const perimeterWalls = useMemo(() => {
    const count = 16;
    const walls: Array<{
      key: number;
      position: [number, number, number];
      rotation: [number, number, number];
      halfWidth: number;
    }> = [];
    const halfWidth = PEDESTAL_WALL_RADIUS * Math.tan(Math.PI / count) * 1.05;

    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2;
      const x = Math.cos(theta) * PEDESTAL_WALL_RADIUS;
      const z = Math.sin(theta) * PEDESTAL_WALL_RADIUS;
      walls.push({
        key: i,
        position: [x, PEDESTAL_WALL_HEIGHT * 0.5, z],
        rotation: [0, -theta + Math.PI * 0.5, 0],
        halfWidth,
      });
    }
    return walls;
  }, []);

  const contactOpacity = atmosphere === 'marfil' ? 0.42 : atmosphere === 'ocaso' ? 0.52 : 0.62;

  return (
    <group>
      {/* Static Physics Colliders */}
      <RigidBody type="fixed" colliders={false} friction={0.82} restitution={0.22}>
        {/* 1. Deep solid pedestal foundation cylinder whose top planar face is strictly at y = 0.000 (prevents tunneling at any frame rate) */}
        <CylinderCollider args={[2.0, PEDESTAL_RADIUS]} position={[0, -2.0, 0]} />

        {/* 2. Central sculptural trunk collider so gifts bounce organically off the core */}
        <CylinderCollider args={[1.6, TRUNK_COLLIDER_RADIUS]} position={[0, 1.6, 0]} />

        {/* 3. Invisible 16-segment perimeter retention ring at r = 2.40 */}
        {perimeterWalls.map((w) => (
          <CuboidCollider
            key={w.key}
            args={[w.halfWidth, PEDESTAL_WALL_HEIGHT * 0.5, 0.06]}
            position={w.position}
            rotation={w.rotation}
            friction={0.35}
            restitution={0.32}
          />
        ))}
      </RigidBody>

      {/* Visual Turned Terrazzo Slab (top = 0.000) with high-frequency Sobel NormalMap & RoughnessMap */}
      <mesh geometry={slabGeometry} receiveShadow castShadow>
        <meshPhysicalMaterial
          map={textures.map}
          roughnessMap={textures.roughnessMap}
          normalMap={textures.normalMap}
          normalScale={normalScale}
          roughness={0.72}
          metalness={0.05}
          clearcoat={0.32}
          clearcoatRoughness={0.28}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Inlaid Brushed Brass Fillet Ring along the slab waist */}
      <mesh position={[0, -0.095, 0]}>
        <cylinderGeometry args={[PEDESTAL_RADIUS - 0.002, PEDESTAL_RADIUS - 0.002, 0.014, 112, 1, true]} />
        <meshStandardMaterial color="#d5b26e" metalness={0.92} roughness={0.24} />
      </mesh>

      {/* Subtle Upper Brass Medallion Inlay Ring flush at y = 0.0008 */}
      <mesh position={[0, 0.0008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[2.37, 2.386, 112]} />
        <meshStandardMaterial color="#cfa963" metalness={0.88} roughness={0.28} />
      </mesh>

      {/* Dark Recessed Architectural Plinth (Zócalo retranqueado oscuro) for floating museum effect */}
      <mesh position={[0, -PEDESTAL_THICKNESS - 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[PEDESTAL_RADIUS - 0.44, PEDESTAL_RADIUS - 0.5, 0.12, 96]} />
        <meshStandardMaterial color="#151514" roughness={0.72} metalness={0.18} />
      </mesh>

      {/* Live Contact Shadows right above the terrazzo surface (y = 0.003) */}
      <ContactShadows
        position={[0, 0.003, 0]}
        opacity={contactOpacity}
        scale={5.4}
        blur={1.85}
        far={2.6}
        resolution={512}
        color="#14110e"
      />

      {/* Floating Pedestal Floor Grounding Shadow at y = -0.46 */}
      <mesh position={[0, -0.46, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3.35, 64]} />
        <meshBasicMaterial
          color="#070706"
          transparent
          opacity={atmosphere === 'marfil' ? 0.16 : 0.34}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
