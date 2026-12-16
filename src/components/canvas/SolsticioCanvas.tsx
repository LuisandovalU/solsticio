import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { AtmosphereRig } from './AtmosphereRig';
import { TerrazzoPedestalVisual } from './TerrazzoPedestal';
import { SculpturalTree } from './SculpturalTree';
import { PrismStar } from './PrismStar';
import { SpiralGarland } from './SpiralGarland';
import { VolumetricSnow } from './VolumetricSnow';
import { CameraDirector } from './CameraDirector';
// PostProcessingRig is lazy-loaded below (see LazyPostProcessingRig).
import { CursorWindSensor } from './CursorWindSensor';
import { CelestialAstrolabe } from './CelestialAstrolabe';
import { SolsticeCausticsRing } from './SolsticeCausticsRing';
import { AuroraRibbons3D } from './AuroraRibbons3D';
import { ConstellationThreads } from './ConstellationThreads';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { resetIntroTimeline } from '../../utils/introTimeline';
import { createSafeWebGLRenderer, isConstrainedGpu } from '../../utils/webglRenderer';
import { registerSceneCanvas } from '../../features/story/sceneCapture';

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

// Rapier lives in its own async chunk: the tree/atmosphere paint first and
// gift physics streams in afterwards, instead of blocking first render on
// the WASM payload on slow mobile connections.
const PhysicsLayer = lazy(() =>
  import('./PhysicsLayer').then((m) => ({ default: m.PhysicsLayer })),
);

// The composer (N8AO + Bloom + ACES) compiles many shader programs on first
// render; loading it lazily keeps that off the critical first-frame path
// (INP/TBT) while the 1.8s intro dolly covers the brief pop-in.
const LazyPostProcessingRig = lazy(() =>
  import('./PostProcessingRig').then((m) => ({ default: m.PostProcessingRig })),
);

/**
 * Adaptive DPR via drei's PerformanceMonitor (canonical pmndrs pattern):
 * starts at the Canvas dpr ceiling, then steps the renderer's pixel ratio
 * down gradually (factor 1 -> 0 mapped to initialDpr -> max(1, 0.65*initialDpr))
 * if sustained FPS falls below the monitor bounds on mobile GPUs. After a few
 * flip-flops it settles on the lowest baseline and stops sampling, avoiding
 * ping-pong. drei's <AdaptiveDpr> was evaluated and not used: it only reacts
 * to R3F performance.regress() (controls `regress` flag), which this scene
 * does not wire up, so it would never respond to sustained low FPS.
 */
function AdaptivePerformanceRig() {
  const setDpr = useThree((s) => s.setDpr);
  const initialDpr = useThree((s) => s.viewport.initialDpr) || 1;

  const handleChange = useCallback(
    ({ factor }: { factor: number }) => {
      const target = THREE.MathUtils.clamp(
        initialDpr * (0.65 + 0.35 * factor),
        1,
        initialDpr,
      );
      setDpr(target);
    },
    [initialDpr, setDpr],
  );

  const handleFallback = useCallback(() => {
    setDpr(Math.max(1, initialDpr * 0.65));
  }, [initialDpr, setDpr]);

  return (
    <PerformanceMonitor
      factor={1}
      step={0.1}
      flipflops={3}
      onChange={handleChange}
      onFallback={handleFallback}
    />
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
      <SceneSubsystemBoundary>
        <Suspense fallback={null}>
          <PhysicsLayer />
        </Suspense>
      </SceneSubsystemBoundary>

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
        <Suspense fallback={null}>
          <LazyPostProcessingRig />
        </Suspense>
      </SceneSubsystemBoundary>
    </>
  );
}

function WebGLUnavailable() {
  const setIntroComplete = useSolsticioStore((s) => s.setIntroComplete);

  useEffect(() => {
    setIntroComplete(true);
  }, [setIntroComplete]);

  return (
    <div className="flex h-full w-full items-center justify-center px-8 text-center">
      <p className="max-w-xs text-sm leading-relaxed text-[#f4efe4]/80">
        Este teléfono no pudo abrir el árbol en 3D. Recarga la página; los controles siguen disponibles.
      </p>
    </div>
  );
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    return this.state.hasError ? <WebGLUnavailable /> : this.props.children;
  }
}

export function SolsticioCanvas() {
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const selectGift = useSolsticioStore((s) => s.selectGift);
  const [constrainedGpu] = useState(() => isConstrainedGpu());
  // Pause the whole render/physics loop while the tab is hidden: no GPU work
  // (composer, snow, Rapier stepping) drains battery in the background, and
  // returning resumes cleanly instead of replaying a huge clamped delta.
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );

  useEffect(() => {
    const onVisibilityChange = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return (
    <div className="fixed inset-0 h-full w-full">
      <CanvasErrorBoundary>
        <Canvas
          frameloop={isTabHidden ? 'never' : 'always'}
          shadows={constrainedGpu ? false : { type: THREE.PCFShadowMap }}
          dpr={constrainedGpu ? [1, 1.25] : [1, 1.5]}
          camera={{
            fov: 35,
            near: 0.15,
            far: 120,
            position: [1.55, 5.95, 10.65],
          }}
          gl={(defaults) =>
            createSafeWebGLRenderer({
              ...defaults,
              antialias: !constrainedGpu,
              preserveDrawingBuffer: true,
              powerPreference: constrainedGpu ? 'default' : 'high-performance',
            })
          }
          onCreated={({ camera, gl }) => {
            gl.toneMapping = THREE.NoToneMapping;
            gl.domElement.style.touchAction = 'none';
            registerSceneCanvas(gl.domElement);
            // Layer 1 renders surrealist astrolabe, caustics, aurora silk & open-gift sparkles while keeping ContactShadows clean
            camera.layers.enable(1);
          }}
          onPointerMissed={(e) => {
            if (selectedGiftId && e.type === 'click') {
              selectGift(null);
            }
          }}
        >
          <AdaptivePerformanceRig />
          <Suspense fallback={null}>
            <SceneContent />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
