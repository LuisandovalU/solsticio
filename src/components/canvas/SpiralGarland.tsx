import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTreeEnvelopeRadiusAtY } from '../../utils/treeMath';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const BULB_COUNT = 60;
const SPIRAL_TURNS = 5.75;
const START_Y = 0.86;
const END_Y = 4.52;

interface BulbPlacement {
  position: THREE.Vector3;
  socketPosition: THREE.Vector3;
  quaternion: THREE.Quaternion;
  normalizedY: number;
  freqA: number;
  freqB: number;
  phaseA: number;
  phaseB: number;
}

export function SpiralGarland() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);

  const groupRef = useRef<THREE.Group>(null);
  const socketMeshRef = useRef<THREE.InstancedMesh>(null);
  const bulbMeshRef = useRef<THREE.InstancedMesh>(null);

  const { tubeGeom, bulbGeom, socketGeom, placements } = useMemo(() => {
    // 1. Helical CatmullRomCurve3 (5.75 turns) hugging the 8 sculptural tiers + organic catenary sag
    const curveSamples = 260;
    const pts: THREE.Vector3[] = [];

    for (let i = 0; i <= curveSamples; i++) {
      const t = i / curveSamples;
      const yBase = THREE.MathUtils.lerp(START_Y, END_Y, t);
      const theta = t * SPIRAL_TURNS * Math.PI * 2;

      // Micro-catenary sag between 8 virtual suspension anchors per revolution
      const spanPhase = (t * SPIRAL_TURNS * 8) % 1;
      const catenaryDroop = Math.sin(spanPhase * Math.PI) * 0.026 * (1 - t * 0.45);
      const y = yBase - catenaryDroop;

      const envR = getTreeEnvelopeRadiusAtY(yBase);
      const r = envR + 0.024 + Math.sin(spanPhase * Math.PI) * 0.008;

      pts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 240, 0.0046, 8, false);

    // 2. Ovoid bulb geometry + miniature brass socket geometry
    const bulb = new THREE.SphereGeometry(0.022, 16, 16);
    bulb.scale(0.85, 1.32, 0.85);

    const socket = new THREE.CylinderGeometry(0.009, 0.011, 0.018, 12);

    // 3. Precompute 60 exact bulb & socket transforms hanging outward/downward from the spiral cable
    const list: BulbPlacement[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < BULB_COUNT; i++) {
      const u = (i + 0.4) / BULB_COUNT;
      const cablePt = curve.getPointAt(u);
      const radialOut = new THREE.Vector3(cablePt.x, 0, cablePt.z).normalize();
      // Gently angled outward & downward like real studio miniature filament drops
      const hangDir = radialOut.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, -0.84, 0)).normalize();

      const socketPos = cablePt.clone().addScaledVector(hangDir, 0.009);
      const bulbPos = cablePt.clone().addScaledVector(hangDir, 0.03);

      const quat = new THREE.Quaternion().setFromUnitVectors(up, hangDir.clone().negate());

      list.push({
        position: bulbPos,
        socketPosition: socketPos,
        quaternion: quat,
        normalizedY: u,
        freqA: 1.5 + ((i * 7) % 11) * 0.24,
        freqB: 3.1 + ((i * 13) % 9) * 0.37,
        phaseA: i * 0.71,
        phaseB: i * 1.93,
      });
    }

    return {
      tubeGeom: tube,
      bulbGeom: bulb,
      socketGeom: socket,
      placements: list,
    };
  }, []);

  // Populate static socket matrices & initial bulb matrices
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (socketMeshRef.current) {
      placements.forEach((p, idx) => {
        dummy.position.copy(p.socketPosition);
        dummy.quaternion.copy(p.quaternion);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        socketMeshRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      socketMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bulbMeshRef.current) {
      // Start all 60 bulbs dark at t = 0 so the golden wave ignites them cleanly from bottom to top
      const darkInitColor = new THREE.Color(0, 0, 0);
      placements.forEach((p, idx) => {
        dummy.position.copy(p.position);
        dummy.quaternion.copy(p.quaternion);
        dummy.scale.set(0.75, 0.75, 0.75);
        dummy.updateMatrix();
        bulbMeshRef.current!.setMatrixAt(idx, dummy.matrix);
        bulbMeshRef.current!.setColorAt(idx, darkInitColor);
      });
      bulbMeshRef.current.instanceMatrix.needsUpdate = true;
      if (bulbMeshRef.current.instanceColor) {
        bulbMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [placements]);

  const tempColor = useMemo(() => new THREE.Color(), []);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const elapsedClock = state.clock.getElapsedTime();
    const sinceLoad = getIntroElapsed(elapsedClock);

    const nowMs = performance.now();
    const sincePulse = pulseTimestamp > 0 ? (nowMs - pulseTimestamp) / 1000 : 999;
    const sinceShake = shakeTimestamp > 0 ? (nowMs - shakeTimestamp) / 1000 : 999;

    // Couple garland sway gently to the sculptural trunk oscillation & breathing levitation
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(elapsedClock * 1.22 - 1.6) * 0.012;
      if (sinceShake < 3.6) {
        const decay = Math.exp(-1.8 * sinceShake);
        groupRef.current.rotation.z = Math.sin(sinceShake * 14.8 - 0.15) * 0.044 * decay;
        groupRef.current.rotation.x = Math.cos(sinceShake * 12.6 - 0.15) * 0.032 * decay;
        groupRef.current.rotation.y =
          Math.sin(elapsedClock * 0.38) * 0.025 +
          Math.sin(sinceShake * 17.5) * 0.035 * decay;
      } else {
        groupRef.current.rotation.set(0, Math.sin(elapsedClock * 0.38) * 0.025, 0);
      }
    }

    if (!bulbMeshRef.current) return;

    // Base HDR intensity adapted to atmosphere so Selective Bloom (>1.0) gleams cleanly without blowing out tiers
    const atmoBaseHdr =
      atmosphere === 'solsticio' ? 1.68 : atmosphere === 'ocaso' ? 1.38 : 1.08;

    // Warm filament color palette (warmer ember-gold in Obsidiana, warm champagne in Gres/Cristal)
    const baseR = 1.0;
    const baseG = edition === 'obsidiana' ? 0.72 : 0.83;
    const baseB = edition === 'obsidiana' ? 0.36 : 0.52;

    for (let i = 0; i < BULB_COUNT; i++) {
      const p = placements[i];

      // 1. Opening Golden Light Wave: ascends from bulb 0 (t=0.06s) -> bulb 59 (t=1.42s) to ignite the PrismStar
      const ignitionDelay = 0.06 + (i / (BULB_COUNT - 1)) * 1.36;
      const ceremonyProgress = smoothstep(ignitionDelay, ignitionDelay + 0.18, sinceLoad);
      const waveLocal = (sinceLoad - ignitionDelay) / 0.34;
      const ceremonyFlash =
        waveLocal > 0 && waveLocal < 1
          ? Math.sin(waveLocal * Math.PI) * 2.25
          : 0;

      // 2. Multi-harmonic organic filament shimmer
      const twinkle =
        0.86 +
        0.11 * Math.sin(elapsedClock * p.freqA + p.phaseA) +
        0.07 * Math.cos(elapsedClock * p.freqB + p.phaseB);

      // 3. Vertical HDR transformation wave when changing Edition or Shaking the tree
      let pulseBoost = 0;
      if (sincePulse < 1.65) {
        const waveCenter = sincePulse * 0.88; // sweeps 0..1 vertically in ~1.1s
        const distToWave = Math.abs(p.normalizedY - waveCenter);
        const waveEnvelope = Math.max(0, 1 - distToWave * 4.2);
        pulseBoost = waveEnvelope * Math.exp(-0.7 * sincePulse) * 2.85;
      }

      const steadyHdr = ceremonyProgress * (atmoBaseHdr * twinkle + pulseBoost);
      // Molten 24k gold tint on the ascending wave crest
      const rHdr = baseR * steadyHdr + 1.0 * ceremonyFlash;
      const gHdr = baseG * steadyHdr + 0.82 * ceremonyFlash;
      const bHdr = baseB * steadyHdr + 0.36 * ceremonyFlash;

      tempColor.setRGB(rHdr, gHdr, bHdr);
      bulbMeshRef.current.setColorAt(i, tempColor);

      // Tactile bulb bloom scale as the golden crest ignites each filament
      const baseScale = THREE.MathUtils.lerp(0.76, 1.0, ceremonyProgress);
      const scalePop = baseScale + Math.min(0.36, (ceremonyFlash + pulseBoost) * 0.11);
      dummyObj.position.copy(p.position);
      dummyObj.quaternion.copy(p.quaternion);
      dummyObj.scale.setScalar(scalePop);
      dummyObj.updateMatrix();
      bulbMeshRef.current.setMatrixAt(i, dummyObj.matrix);
    }

    bulbMeshRef.current.instanceMatrix.needsUpdate = true;
    if (bulbMeshRef.current.instanceColor) {
      bulbMeshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Fine Twisted Metallic Spiral Cable */}
      <mesh geometry={tubeGeom}>
        <meshStandardMaterial
          color={edition === 'obsidiana' ? '#b8944f' : '#574c3b'}
          metalness={0.82}
          roughness={0.34}
        />
      </mesh>

      {/* 60 Brushed Brass Miniature Sockets */}
      <instancedMesh ref={socketMeshRef} args={[socketGeom, undefined, BULB_COUNT]}>
        <meshStandardMaterial color="#d8b56d" metalness={0.94} roughness={0.22} />
      </instancedMesh>

      {/* 60 HDR Ovoid Filament Bulbs (toneMapped={false} for crisp selective ACES bloom) */}
      <instancedMesh ref={bulbMeshRef} args={[bulbGeom, undefined, BULB_COUNT]}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
