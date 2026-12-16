import { Suspense, useMemo } from 'react';
import { CuboidCollider, CylinderCollider, Physics, RigidBody } from '@react-three/rapier';
import { PhysicsGift } from './PhysicsGift';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  PEDESTAL_RADIUS,
  PEDESTAL_WALL_HEIGHT,
  PEDESTAL_WALL_RADIUS,
  TRUNK_COLLIDER_RADIUS,
} from '../../utils/treeMath';

/**
 * Fixed pedestal/trunk/perimeter colliders. Lives here (not in
 * TerrazzoPedestal.tsx) so importing the eager pedestal *visual* never
 * pulls Rapier into the initial chunk.
 */
function TerrazzoColliders() {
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

  return (
    <RigidBody type="fixed" colliders={false} friction={0.82} restitution={0.22}>
      <CylinderCollider args={[2.0, PEDESTAL_RADIUS]} position={[0, -2.0, 0]} />
      <CylinderCollider args={[1.6, TRUNK_COLLIDER_RADIUS]} position={[0, 1.6, 0]} />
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
  );
}

/**
 * Rapier physics world (WASM + colliders). Loaded lazily from SolsticioCanvas
 * via React.lazy so Rapier's ~2 MB JS/WASM stays out of the initial chunk;
 * the sculptural tree, pedestal and atmosphere render immediately while
 * gift bodies drop in once this chunk arrives (Suspense fallback: null).
 */
export function PhysicsLayer() {
  const gifts = useSolsticioStore((s) => s.gifts);
  return (
    <Suspense fallback={null}>
      <Physics gravity={[0, -14.8, 0]} timeStep={1 / 60}>
        <TerrazzoColliders />
        {gifts.map((gift) => (
          <PhysicsGift key={gift.id} gift={gift} />
        ))}
      </Physics>
    </Suspense>
  );
}
