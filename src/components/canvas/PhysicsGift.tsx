import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html, Sparkles } from '@react-three/drei';
import {
  BallCollider,
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  type RapierRigidBody,
} from '@react-three/rapier';
import * as THREE from 'three';
import { WAX_SEALS, type GiftItem } from '../../types/solsticio';
import { giftLookOf } from '../../utils/giftLook';
import { GiftSculpture } from './GiftSculpture';
import {
  flipGiftInAir,
  nudgeSingleGift,
  registerGiftBody,
} from '../../utils/physicsRegistry';
import { soundEngine } from '../../utils/soundEngine';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { evaluateElasticSpring, getIntroElapsed } from '../../utils/introTimeline';
import { GIFT_SURPRISE_LABEL } from '../../utils/moderationUtils';

interface PhysicsGiftProps {
  gift: GiftItem;
}

function GiftSurrealAura({
  isSelected,
  isHovered,
  gift,
  pieceNumber,
  haloRef,
}: {
  isSelected: boolean;
  isHovered: boolean;
  gift: GiftItem;
  pieceNumber: number;
  haloRef: React.RefObject<THREE.Mesh | null>;
}) {
  const auraGroupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    auraGroupRef.current?.traverse((obj) => {
      obj.layers.set(1);
    });
  });

  return (
    <group ref={auraGroupRef}>
      {/* Whisper-thin Golden Anti-Gravity Orbital Halo */}
      <mesh
        ref={haloRef}
        rotation={[Math.PI * 0.5, 0, 0]}
        scale={0.001}
        raycast={() => null}
      >
        <torusGeometry args={[0.31, 0.0026, 10, 64]} />
        <meshBasicMaterial
          color={[1.95, 1.58, 0.92]}
          transparent
          opacity={0.75}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* Floating 3D Museum Exhibition Micro-Plaque on Hover */}
      {isHovered && !isSelected && (
        <Html
          position={[0, 0.34, 0]}
          center
          distanceFactor={8}
          style={{ pointerEvents: 'none' }}
        >
          <div className="flex items-center gap-2 whitespace-nowrap rounded-full border border-[#e8d3a6]/40 bg-[#0d1018]/88 px-3 py-1 text-[10px] font-medium tracking-[0.18em] text-[#f4efe6] uppercase shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <span className="text-[#e8d3a6]">
              N.º {String(pieceNumber).padStart(2, '0')}
            </span>
            <span className="opacity-35">·</span>
            <span>{GIFT_SURPRISE_LABEL}</span>
            <span className="opacity-75">{WAX_SEALS[gift.seal].symbol}</span>
          </div>
        </Html>
      )}

      {/* Ascending Golden Stardust escaping the levitating open gift */}
      {isSelected && (
        <group position={[0, 0.16, 0]}>
          <Sparkles
            count={26}
            scale={[0.45, 0.55, 0.45]}
            size={2.2}
            speed={0.52}
            opacity={0.88}
            color="#ffe3a3"
          />
        </group>
      )}
    </group>
  );
}

export function PhysicsGift({ gift }: PhysicsGiftProps) {
  const gifts = useSolsticioStore((s) => s.gifts);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const selectGift = useSolsticioStore((s) => s.selectGift);
  const setHoveredGift = useSolsticioStore((s) => s.setHoveredGift);
  const triggerPulse = useSolsticioStore((s) => s.triggerPulse);
  const isSelected = selectedGiftId === gift.id;
  const pieceNumber = Math.max(1, gifts.findIndex((g) => g.id === gift.id) + 1);

  const [isHovered, setIsHovered] = useState(false);

  const bodyRef = useRef<RapierRigidBody>(null);
  const levitationGroupRef = useRef<THREE.Group>(null);
  const haloMeshRef = useRef<THREE.Mesh>(null);
  const lidGroupRef = useRef<THREE.Group>(null);
  const orbCrystalRef = useRef<THREE.Group>(null);
  const innerGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Spring physics state for physical lid lift & tilt + magnetic hover + acrobatic flip
  const lidOpenProgress = useRef(0);
  const lidOpenVelocity = useRef(0);
  const hoverProgress = useRef(0);
  const flipGlowBoostRef = useRef(0);
  const hasLandedRippleRef = useRef(!gift.isFreshDrop);
  const clickTimerRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (useSolsticioStore.getState().introComplete) return;
    levitationGroupRef.current?.scale.setScalar(0.001);
  }, []);

  useEffect(() => {
    const body = bodyRef.current;
    registerGiftBody(gift.id, body);

    // Apply initial angular tumble velocity when freshly dropped from y = 5.6
    if (body && gift.isFreshDrop) {
      body.setAngvel(
        {
          x: (Math.random() - 0.5) * 2.4,
          y: (Math.random() - 0.5) * 2.8,
          z: (Math.random() - 0.5) * 2.4,
        },
        true
      );
    }

    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      registerGiftBody(gift.id, null);
    };
  }, [gift.id, gift.isFreshDrop]);

  useFrame((state, delta) => {
    // Safety perimeter guard: ensure no gift ever escapes the pedestal into the void
    const body = bodyRef.current;
    if (body) {
      const tr = body.translation();
      if (tr.y < -0.45 || Math.hypot(tr.x, tr.z) > 2.46) {
        const safeAngle = Math.random() * Math.PI * 2;
        const safeR = 1.25 + Math.random() * 0.35;
        body.setTranslation(
          { x: Math.cos(safeAngle) * safeR, y: 0.95, z: Math.sin(safeAngle) * safeR },
          true
        );
        body.setLinvel({ x: 0, y: -0.5, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
    }

    const dt = Math.min(delta, 0.035);
    const target = isSelected ? 1 : 0;

    // Second-order damped spring for lid lift & tilt (stiffness = 140, damping = 14)
    const force = (target - lidOpenProgress.current) * 140;
    lidOpenVelocity.current = (lidOpenVelocity.current + force * dt) * Math.exp(-13.5 * dt);
    lidOpenProgress.current += lidOpenVelocity.current * dt;

    const p = Math.max(0, lidOpenProgress.current);
    const nowSec = performance.now() * 0.001;

    // Smooth magnetic hover interpolation
    hoverProgress.current = THREE.MathUtils.lerp(
      hoverProgress.current,
      isHovered || isSelected ? 1 : 0,
      dt * 11
    );
    const hProg = hoverProgress.current;

    // Surrealist Anti-Gravity Levitation & Slow Showcase Rotation when Gift is Opened
    if (levitationGroupRef.current) {
      const floatWave = Math.sin(nowSec * 2.35 + gift.spawnPosition[0]) * 0.015 * p;
      const hoverLift = hProg * 0.014;
      levitationGroupRef.current.position.y = p * 0.115 + floatWave + hoverLift;

      if (p > 0.01) {
        levitationGroupRef.current.rotation.y += dt * 0.42 * p;
      } else {
        levitationGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          levitationGroupRef.current.rotation.y,
          0,
          dt * 6
        );
      }

      const emerge = evaluateElasticSpring(
        getIntroElapsed(state.clock.elapsedTime),
        0.38 + (pieceNumber - 1) * 0.05,
        0.7
      );
      const targetScale = (1 + hProg * 0.042 + p * 0.035) * Math.max(0.001, emerge);
      levitationGroupRef.current.scale.setScalar(targetScale);
    }

    // Golden Orbital Halo Scale (blooms during freefall comet descent, hover, flip, or open inspection)
    if (haloMeshRef.current) {
      const currentY = body ? body.translation().y : 0.25;
      const freefallEnergy = THREE.MathUtils.clamp((currentY - 0.55) / 1.5, 0, 1);
      const haloActivity = Math.max(
        p,
        hProg * 0.62,
        flipGlowBoostRef.current,
        freefallEnergy
      );
      const haloScale = haloActivity > 0.02 ? 0.65 + haloActivity * 0.45 : 0.001;
      haloMeshRef.current.scale.setScalar(haloScale);
      haloMeshRef.current.rotation.z = nowSec * 0.95;
      haloMeshRef.current.rotation.x = Math.PI * 0.5 + Math.sin(nowSec * 1.8) * 0.14;
    }

    if (lidGroupRef.current) {
      // Physical lid lifts upward and tilts gracefully backward to reveal warm light within
      lidGroupRef.current.position.y = p * 0.135;
      lidGroupRef.current.position.z = -p * 0.048;
      lidGroupRef.current.rotation.x = -p * 0.52;
      lidGroupRef.current.rotation.z = p * 0.12;
    }

    // Rotate inner floating golden crystal/scroll inside Refractive Orbs
    if (orbCrystalRef.current) {
      const spinRate = isSelected ? 2.4 : 0.72;
      orbCrystalRef.current.rotation.y += dt * spinRate;
      orbCrystalRef.current.rotation.x = Math.sin(performance.now() * 0.0018) * 0.22;
      orbCrystalRef.current.position.y = Math.sin(performance.now() * 0.0024) * 0.018;
    }

    if (flipGlowBoostRef.current > 0.001) {
      flipGlowBoostRef.current = Math.max(0, flipGlowBoostRef.current - dt * 1.45);
    }
    const flipBoost = flipGlowBoostRef.current;

    if (innerGlowMatRef.current) {
      const hdr =
        gift.archetype === 'orb'
          ? 1.05 + p * 0.7 + flipBoost * 0.9
          : 0.2 + p * 2.4 + flipBoost * 1.8;
      innerGlowMatRef.current.color.setRGB(1.0 * hdr, 0.82 * hdr, 0.48 * hdr);
    }
  });

  const triggerAerialFlip = () => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    if (flipGiftInAir(gift.id)) {
      flipGlowBoostRef.current = 1.0;
      void soundEngine.playGiftFlip(gift.archetype);
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Ignore camera drag releases (> 6px pointer movement)
    if (e.delta > 6) return;

    // Double-click detected (either via browser detail count >= 2 or rapid second click within 220ms)
    if (e.detail >= 2 || clickTimerRef.current !== null) {
      triggerAerialFlip();
      return;
    }

    // Single-click: short 250ms window allows clean double-click flip without opening modal prematurely
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      nudgeSingleGift(gift.id);
      selectGift(gift.id);
      void soundEngine.playGiftOpen(gift.archetype);
    }, 250);
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return;
    triggerAerialFlip();
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setIsHovered(true);
    setHoveredGift(gift.id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setIsHovered(false);
    if (useSolsticioStore.getState().hoveredGiftId === gift.id) {
      setHoveredGift(null);
    }
    document.body.style.cursor = 'auto';
  };

  const handleCollision = () => {
    const body = bodyRef.current;
    if (!body) return;
    try {
      const v = body.linvel();
      const speed = Math.hypot(v.x, v.y, v.z);
      soundEngine.playGiftImpact(gift.id, gift.archetype, speed);

      // Expand a golden caustic shockwave across the terrazzo on first sky-drop touchdown
      if (!hasLandedRippleRef.current && body.translation().y < 0.65) {
        hasLandedRippleRef.current = true;
        triggerPulse();
      }
    } catch {
      // Ignore during teardown
    }
  };

  const look = giftLookOf(gift);
  const glass = look.archetype === 'orb';
  const cylinder =
    look.archetype === 'hatbox' ||
    look.archetype === 'bombonera' ||
    look.archetype === 'prisma';

  const collider =
    look.archetype === 'orb' ? (
      <BallCollider args={[0.205]} />
    ) : look.archetype === 'hatbox' ? (
      <CylinderCollider args={[0.175, 0.215]} />
    ) : look.archetype === 'bombonera' ? (
      <CylinderCollider args={[0.11, 0.24]} />
    ) : look.archetype === 'prisma' ? (
      <CylinderCollider args={[0.175, 0.23]} />
    ) : look.archetype === 'cofre' ? (
      <CuboidCollider args={[0.25, 0.125, 0.16]} />
    ) : (
      <CuboidCollider args={[0.19, 0.175, 0.19]} />
    );

  return (
    <RigidBody
      ref={bodyRef}
      ccd
      canSleep={false}
      position={gift.spawnPosition}
      rotation={gift.spawnRotation}
      colliders={false}
      restitution={glass ? 0.46 : cylinder ? 0.26 : 0.28}
      friction={glass ? 0.48 : 0.76}
      linearDamping={glass ? 0.42 : 0.35}
      angularDamping={glass ? 0.92 : 0.58}
      onCollisionEnter={handleCollision}
    >
      {collider}
      <group
        ref={levitationGroupRef}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <GiftSurrealAura
          isSelected={isSelected}
          isHovered={isHovered}
          gift={gift}
          pieceNumber={pieceNumber}
          haloRef={haloMeshRef}
        />
        <GiftSculpture
          look={look}
          lidRef={lidGroupRef}
          orbCrystalRef={orbCrystalRef}
          innerGlowMatRef={innerGlowMatRef}
        />
      </group>
    </RigidBody>
  );
}
