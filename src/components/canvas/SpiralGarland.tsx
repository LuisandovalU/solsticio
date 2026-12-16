import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTreeEnvelopeRadiusAtY } from '../../utils/treeMath';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { getIntroElapsed, smoothstep } from '../../utils/introTimeline';

const BULB_COUNT = 112;
const SPIRAL_TURNS = 7.25;
const START_Y = 0.82;
const END_Y = 4.62;

/**
 * Classic warm-incandescent C7 Christmas jewel bulb hues (linear HDR ratios > 1.0 so ACES + Selective Bloom
 * produce a creamy incandescent filament core surrounded by rich festive color halos).
 */
const CLASSIC_CHRISTMAS_BULB_RGB: ReadonlyArray<[number, number, number]> = [
  [1.18, 0.19, 0.14], // Rojo Rubí Navideño
  [1.15, 0.84, 0.28], // Oro Cálido Incandescente
  [0.14, 1.06, 0.38], // Verde Pino Esmeralda
  [0.24, 0.62, 1.22], // Azul Zafiro Invernal
  [1.18, 0.52, 0.13], // Ámbar Mandarina
];

interface BulbPlacement {
  position: THREE.Vector3;
  socketPosition: THREE.Vector3;
  quaternion: THREE.Quaternion;
  normalizedY: number;
  colorIndex: number;
  channel: number;
  freqA: number;
  freqB: number;
  phaseA: number;
  phaseB: number;
}

/**
 * Sculpted C7 Flame-Tipped Christmas Light Bulb (LatheGeometry):
 * Neck at y = 0 -> plump rounded glass belly -> classic tapered C7 candle tip at y = 0.062.
 */
function createC7ChristmasBulbGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.009, -0.002),
    new THREE.Vector2(0.013, 0.006),
    new THREE.Vector2(0.021, 0.017),
    new THREE.Vector2(0.023, 0.027),
    new THREE.Vector2(0.020, 0.038),
    new THREE.Vector2(0.013, 0.050),
    new THREE.Vector2(0.005, 0.060),
    new THREE.Vector2(0.0001, 0.065),
  ];
  const geom = new THREE.LatheGeometry(pts, 18);
  geom.computeVertexNormals();
  return geom;
}

export function SpiralGarland() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const lightsMode = useSolsticioStore((s) => s.lightsMode);
  const pulseTimestamp = useSolsticioStore((s) => s.pulseTimestamp);
  const shakeTimestamp = useSolsticioStore((s) => s.shakeTimestamp);

  const groupRef = useRef<THREE.Group>(null);
  const socketMeshRef = useRef<THREE.InstancedMesh>(null);
  const bulbMeshRef = useRef<THREE.InstancedMesh>(null);

  const { tubeGeom, bulbGeom, socketGeom, placements } = useMemo(() => {
    // 1. Helical CatmullRomCurve3 (7.25 turns) draping in festive catenary swags around the 8 tiers
    const curveSamples = 320;
    const pts: THREE.Vector3[] = [];

    for (let i = 0; i <= curveSamples; i++) {
      const t = i / curveSamples;
      const yBase = THREE.MathUtils.lerp(START_Y, END_Y, t);
      const theta = t * SPIRAL_TURNS * Math.PI * 2;

      // Festive catenary swags (9 swags per turn, gently shallower toward the apex)
      const spanPhase = (t * SPIRAL_TURNS * 9) % 1;
      const catenaryDroop = Math.sin(spanPhase * Math.PI) * 0.036 * (1 - t * 0.48);
      const y = yBase - catenaryDroop;

      const envR = getTreeEnvelopeRadiusAtY(yBase);
      const r = envR + 0.028 + Math.sin(spanPhase * Math.PI) * 0.012;

      pts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 300, 0.0055, 8, false);

    // 2. Classic C7 flame-tip Christmas bulb + miniature ribbed socket
    const bulb = createC7ChristmasBulbGeometry();
    const socket = new THREE.CylinderGeometry(0.0105, 0.012, 0.02, 12);

    // 3. Precompute 112 C7 Christmas bulbs alternating outward/upward & outward/downward along the cord
    const list: BulbPlacement[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < BULB_COUNT; i++) {
      const u = (i + 0.45) / BULB_COUNT;
      const cablePt = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      const radialOut = new THREE.Vector3(cablePt.x, 0, cablePt.z).normalize();

      // Alternate slight upward/outward festive tilt like real clipped Christmas string lights
      const tiltY = i % 2 === 0 ? 0.34 : -0.42;
      const sideJitter = ((i % 3) - 1) * 0.16;
      const pointDir = radialOut
        .clone()
        .multiplyScalar(0.86)
        .add(new THREE.Vector3(0, tiltY, 0))
        .addScaledVector(tangent, sideJitter)
        .normalize();

      const socketPos = cablePt.clone().addScaledVector(pointDir, 0.01);
      const bulbPos = cablePt.clone().addScaledVector(pointDir, 0.019);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, pointDir);

      list.push({
        position: bulbPos,
        socketPosition: socketPos,
        quaternion: quat,
        normalizedY: u,
        colorIndex: i % CLASSIC_CHRISTMAS_BULB_RGB.length,
        channel: i % 2,
        freqA: 1.45 + ((i * 7) % 11) * 0.21,
        freqB: 2.85 + ((i * 13) % 9) * 0.31,
        phaseA: i * 0.67,
        phaseB: i * 1.83,
      });
    }

    return {
      tubeGeom: tube,
      bulbGeom: bulb,
      socketGeom: socket,
      placements: list,
    };
  }, []);

  const tempColor = useMemo(() => new THREE.Color(), []);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  // Populate static socket matrices & initial bulb matrices
  useEffect(() => {
    const socketMesh = socketMeshRef.current;
    const bulbMesh = bulbMeshRef.current;

    if (socketMesh) {
      placements.forEach((p, idx) => {
        dummyObj.position.copy(p.socketPosition);
        dummyObj.quaternion.copy(p.quaternion);
        dummyObj.scale.set(1, 1, 1);
        dummyObj.updateMatrix();
        socketMesh.setMatrixAt(idx, dummyObj.matrix);
      });
      socketMesh.instanceMatrix.needsUpdate = true;
    }

    if (bulbMesh) {
      tempColor.setRGB(0, 0, 0);
      placements.forEach((p, idx) => {
        dummyObj.position.copy(p.position);
        dummyObj.quaternion.copy(p.quaternion);
        dummyObj.scale.set(0.75, 0.75, 0.75);
        dummyObj.updateMatrix();
        bulbMesh.setMatrixAt(idx, dummyObj.matrix);
        bulbMesh.setColorAt(idx, tempColor);
      });
      bulbMesh.instanceMatrix.needsUpdate = true;
      if (bulbMesh.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
    }

    // Free instance buffers + memoized geometries on unmount (declarative
    // materials are auto-disposed by R3F).
    return () => {
      socketMesh?.dispose();
      bulbMesh?.dispose();
      tubeGeom.dispose();
      bulbGeom.dispose();
      socketGeom.dispose();
    };
  }, [placements, dummyObj, tempColor, tubeGeom, bulbGeom, socketGeom]);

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

    // Base HDR intensity adapted to atmosphere so Selective Bloom (>1.0) gleams richly
    const atmoBaseHdr =
      atmosphere === 'solsticio' ? 1.62 : atmosphere === 'ocaso' ? 1.36 : 1.12;

    const isMulticolor = lightsMode === 'navidenas';
    const warmR = 1.05;
    const warmG = edition === 'obsidiana' ? 0.74 : 0.84;
    const warmB = edition === 'obsidiana' ? 0.38 : 0.50;

    for (let i = 0; i < BULB_COUNT; i++) {
      const p = placements[i];

      // 1. Opening Light Wave: ascends from bulb 0 (t=0.06s) -> bulb 111 (t=1.42s)
      const ignitionDelay = 0.06 + (i / (BULB_COUNT - 1)) * 1.36;
      const ceremonyProgress = smoothstep(ignitionDelay, ignitionDelay + 0.18, sinceLoad);
      const waveLocal = (sinceLoad - ignitionDelay) / 0.34;
      const ceremonyFlash =
        waveLocal > 0 && waveLocal < 1 ? Math.sin(waveLocal * Math.PI) * 2.15 : 0;

      // 2. Classic alternating 2-channel Christmas twinkle + organic filament shimmer
      const channelCadence = isMulticolor
        ? 0.92 + 0.22 * Math.sin(elapsedClock * 2.15 + p.channel * Math.PI)
        : 1.0;
      const twinkle =
        channelCadence *
        (0.88 +
          0.10 * Math.sin(elapsedClock * p.freqA + p.phaseA) +
          0.06 * Math.cos(elapsedClock * p.freqB + p.phaseB));

      // 3. Vertical HDR transformation wave when changing Edition, Lights Mode, or Shaking
      let pulseBoost = 0;
      if (sincePulse < 1.65) {
        const waveCenter = sincePulse * 0.88;
        const distToWave = Math.abs(p.normalizedY - waveCenter);
        const waveEnvelope = Math.max(0, 1 - distToWave * 4.2);
        pulseBoost = waveEnvelope * Math.exp(-0.7 * sincePulse) * 2.55;
      }

      let baseR = warmR;
      let baseG = warmG;
      let baseB = warmB;
      if (isMulticolor) {
        const rgb = CLASSIC_CHRISTMAS_BULB_RGB[p.colorIndex];
        baseR = rgb[0];
        baseG = rgb[1];
        baseB = rgb[2];
      }

      const steadyHdr = ceremonyProgress * (atmoBaseHdr * twinkle + pulseBoost);
      const rHdr = baseR * steadyHdr + 1.0 * ceremonyFlash;
      const gHdr = baseG * steadyHdr + 0.84 * ceremonyFlash;
      const bHdr = baseB * steadyHdr + 0.42 * ceremonyFlash;

      tempColor.setRGB(rHdr, gHdr, bHdr);
      bulbMeshRef.current.setColorAt(i, tempColor);

      const baseScale = THREE.MathUtils.lerp(0.76, 1.0, ceremonyProgress);
      const scalePop = baseScale + Math.min(0.28, (ceremonyFlash + pulseBoost) * 0.09);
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

  const cordColor =
    edition === 'obsidiana' ? '#5e4b2b' : lightsMode === 'navidenas' ? '#1c3326' : '#4a4133';
  const socketColor = lightsMode === 'navidenas' && edition !== 'obsidiana' ? '#244030' : '#cfa95e';

  return (
    <group ref={groupRef} visible={lightsMode !== 'apagadas'}>
      {/* Twisted Christmas String-Light Cord */}
      <mesh geometry={tubeGeom}>
        <meshStandardMaterial color={cordColor} metalness={0.45} roughness={0.52} />
      </mesh>

      {/* 112 Miniature C7 Christmas Sockets */}
      <instancedMesh ref={socketMeshRef} args={[socketGeom, undefined, BULB_COUNT]}>
        <meshStandardMaterial color={socketColor} metalness={0.62} roughness={0.36} />
      </instancedMesh>

      {/* 112 HDR C7 Flame-Tipped Christmas Bulbs (toneMapped={false} for selective bloom) */}
      <instancedMesh ref={bulbMeshRef} args={[bulbGeom, undefined, BULB_COUNT]}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
