import { Component, Suspense, useEffect, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { AtmosphereRig } from './AtmosphereRig';
import { TerrazzoColliders, TerrazzoPedestalVisual } from './TerrazzoPedestal';
import { SculpturalTree } from './SculpturalTree';
import { PrismStar } from './PrismStar';
import { SpiralGarland } from './SpiralGarland';
import { VolumetricSnow } from './VolumetricSnow';
import { PhysicsGift } from './PhysicsGift';
import { CameraDirector } from './CameraDirector';
import { PostProcessingRig } from './PostProcessingRig';
import { CursorWindSensor } from './CursorWindSensor';
import { CelestialAstrolabe } from './CelestialAstrolabe';
import { SolsticeCausticsRing } from './SolsticeCausticsRing';
import { AuroraRibbons3D } from './AuroraRibbons3D';
import { ConstellationThreads } from './ConstellationThreads';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { resetIntroTimeline } from '../../utils/introTimeline';

/**
 * Isolates optional subsystems (Rapier WASM physics / EffectComposer) so a mobile WebGL
 * driver quirk or slow WASM load can NEVER blank out the core 3D tree & pedestal.
 */
class SceneSubsystemBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

function PhysicsLayer() {
  const gifts = useSolsticioStore((s) => s.gifts);
  return (
    <SceneSubsystemBoundary>
      <Suspense fallback={null}>
        <Physics gravity={[0, -14.8, 0]} timeStep={1 / 60}>
          <TerrazzoColliders />
          {gifts.map((gift) => (
            <PhysicsGift key={gift.id} gift={gift} />
          ))}
        </Physics>
      </Suspense>
    </SceneSubsystemBoundary>
  );
}

function SceneContent() {
  useEffect(() => {
    resetIntroTimeline();
  }, []);

  return (
    <>
      <AtmosphereRig />
      <TerrazzoPedestalVisual />
      <PhysicsLayer />

      <SculpturalTree />
      <PrismStar />
      <SpiralGarland />
      <CelestialAstrolabe />
      <SolsticeCausticsRing />
      <ConstellationThreads />
      <AuroraRibbons3D />
      <VolumetricSnow />

      <CameraDirector />
      <CursorWindSensor />

      <SceneSubsystemBoundary>
        <PostProcessingRig />
      </SceneSubsystemBoundary>
    </>
  );
}

export function SolsticioCanvas() {
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const selectGift = useSolsticioStore((s) => s.selectGift);

  return (
    <div className="fixed inset-0 h-full w-full">
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, 1.5]}
        camera={{
          fov: 35,
          near: 0.15,
          far: 120,
          position: [1.55, 5.95, 10.65],
        }}
        gl={{
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.NoToneMapping,
          powerPreference: 'high-performance',
        }}
        onCreated={({ camera }) => {
          // Layer 1 renders surrealist astrolabe, caustics, aurora silk & open-gift sparkles while keeping ContactShadows clean
          camera.layers.enable(1);
        }}
        onPointerMissed={(e) => {
          if (selectedGiftId && e.type === 'click') {
            selectGift(null);
          }
        }}
      >
        <Suspense fallback={null}>
          <SceneContent />
        </Suspense>
      </Canvas>
    </div>
  );
}
