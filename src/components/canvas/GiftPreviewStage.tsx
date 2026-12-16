import { Component, Suspense, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Sparkles } from 'lucide-react';
import * as THREE from 'three';
import { GIFT_ARCHETYPE_META, WAX_SEALS, type GiftLook } from '../../types/solsticio';
import { GiftSculpture } from './GiftSculpture';
import { createSafeWebGLRenderer, isConstrainedGpu } from '../../utils/webglRenderer';

class PreviewCanvasBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full items-center justify-center px-4 text-center text-xs opacity-70">
          La vista 3D de esta pieza no está disponible en este teléfono.
        </div>
      );
    }
    return this.props.children;
  }
}

function PreviewGift({ look, opened }: { look: GiftLook; opened: boolean }) {
  const spin = useRef<THREE.Group>(null);
  const lidRef = useRef<THREE.Group>(null);
  const orbRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.MeshBasicMaterial>(null);
  const open = useRef(0);

  // Center each archetype vertically so tall & low boxes sit cleanly on the studio plinth at y = -0.175
  const yCenterOffset =
    look.archetype === 'orb'
      ? 0.03
      : look.archetype === 'cofre' || look.archetype === 'bombonera'
        ? -0.065
        : -0.015;

  useFrame((_, delta) => {
    if (spin.current) spin.current.rotation.y += delta * 0.34;
    open.current = THREE.MathUtils.lerp(open.current, opened ? 1 : 0, Math.min(1, delta * 6.5));
    const p = open.current;
    if (lidRef.current) {
      lidRef.current.position.y = p * 0.115;
      lidRef.current.position.z = -p * 0.042;
      lidRef.current.rotation.x = -p * 0.48;
    }
    if (orbRef.current) orbRef.current.rotation.y += delta * (opened ? 1.8 : 0.65);
    if (glowRef.current) {
      const hdr = look.archetype === 'orb' ? 0.95 + p * 0.75 : 0.35 + p * 2.1;
      glowRef.current.color.setRGB(hdr, 0.82 * hdr, 0.48 * hdr);
    }
  });

  return (
    <group ref={spin} position={[0, yCenterOffset, 0]}>
      <GiftSculpture
        look={look}
        lidRef={lidRef}
        orbCrystalRef={orbRef}
        innerGlowMatRef={glowRef}
      />
    </group>
  );
}

export function GiftPreviewStage({
  look,
  message,
  isLight,
  compact = false,
  onSurprise,
}: {
  look: GiftLook;
  message: string;
  isLight: boolean;
  compact?: boolean;
  onSurprise?: () => void;
}) {
  const [opened, setOpened] = useState(false);
  const meta = GIFT_ARCHETYPE_META[look.archetype];
  const seal = WAX_SEALS[look.seal];
  const isOrb = look.archetype === 'orb';

  const floatingPillClass = isLight
    ? 'border-[#191917]/14 bg-white/82 text-[#191917]'
    : 'border-white/14 bg-[#0d111a]/72 text-[#f3efe7]';

  return (
    <div
      className={`overflow-hidden rounded-2xl border ${
        isLight ? 'border-[#191917]/10 bg-[#efebe2]' : 'border-white/10 bg-[#0d111a]'
      }`}
    >
      {/* Pinned 3D viewport: compact height on mobile (shrinks gently when keyboard opens), generous on desktop */}
      <div
        className={`relative transition-[height] duration-300 ease-out ${
          compact ? 'h-32 sm:h-40 md:h-64' : 'h-44 sm:h-52 md:h-64'
        }`}
      >
        <PreviewCanvasBoundary>
        <Canvas
          shadows={isConstrainedGpu() ? false : { type: THREE.PCFSoftShadowMap }}
          dpr={isConstrainedGpu() ? [1, 1.25] : [1, 1.5]}
          camera={{ position: [0.78, 0.48, 1.08], fov: 30, near: 0.1, far: 10 }}
          gl={(defaults) =>
            createSafeWebGLRenderer({
              ...defaults,
              antialias: !isConstrainedGpu(),
              alpha: true,
              powerPreference: isConstrainedGpu() ? 'default' : 'high-performance',
            })
          }
          style={{ touchAction: 'none' }}
        >
          <color attach="background" args={[isLight ? '#efebe2' : '#0d111a']} />
          <ambientLight intensity={0.62} />
          <directionalLight
            position={[1.6, 2.5, 1.4]}
            intensity={1.45}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-near={0.5}
            shadow-camera-far={6}
            shadow-camera-left={-0.6}
            shadow-camera-right={0.6}
            shadow-camera-top={0.6}
            shadow-camera-bottom={-0.6}
            shadow-bias={-0.0008}
            shadow-normalBias={0.015}
          />
          <directionalLight position={[-1.4, 1.0, -0.8]} intensity={0.45} color="#dce8f8" />
          <Suspense fallback={null}>
            <Environment resolution={128} frames={1}>
              <Lightformer
                form="rect"
                intensity={2.6}
                color="#fff6ea"
                scale={[6, 6, 1]}
                position={[0, 4, 1]}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <Lightformer
                form="rect"
                intensity={1.7}
                color="#dce8f5"
                scale={[3, 5, 1]}
                position={[-3, 1.4, 2]}
              />
              <Lightformer
                form="circle"
                intensity={1.4}
                color="#ffe7c2"
                scale={2.4}
                position={[2.4, 1.2, -2]}
              />
            </Environment>
            <PreviewGift look={look} opened={opened} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.175, 0]} receiveShadow>
              <circleGeometry args={[0.38, 48]} />
              <meshStandardMaterial
                color={isLight ? '#e2d7c5' : '#181c26'}
                roughness={0.76}
              />
            </mesh>
            <ContactShadows
              position={[0, -0.172, 0]}
              opacity={0.42}
              scale={1.3}
              blur={2.0}
            />
          </Suspense>
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={0.72}
            maxPolarAngle={1.42}
          />
        </Canvas>
        </PreviewCanvasBoundary>

        {/* Top-left live status badge (visible on mobile where bottom card is hidden to save space) */}
        <div
          className={`pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium backdrop-blur-md md:hidden ${floatingPillClass}`}
        >
          <span className="font-serif-editorial text-sm leading-none">{meta.title}</span>
          <span className="opacity-45">·</span>
          <span className="opacity-80">
            {seal.symbol} {seal.label}
          </span>
        </div>

        {/* Top-right 1-tap Randomize button right inside the 3D stage */}
        {onSurprise && (
          <button
            type="button"
            onClick={onSurprise}
            title="Generar combinación aleatoria"
            className={`absolute top-2.5 right-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium backdrop-blur-md transition-transform active:scale-95 ${floatingPillClass}`}
          >
            <Sparkles className="h-3 w-3" />
            <span>Aleatorio</span>
          </button>
        )}

        {/* Bottom-left touch hint */}
        {!compact && (
          <span className="pointer-events-none absolute bottom-2.5 left-3 text-[10px] opacity-45">
            Gira en 3D
          </span>
        )}

        {/* Bottom-right lid / crystal toggle */}
        <button
          type="button"
          onClick={() => setOpened((v) => !v)}
          className={`absolute right-2.5 bottom-2.5 cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-medium backdrop-blur-md transition-opacity hover:opacity-100 ${floatingPillClass}`}
        >
          {isOrb ? (opened ? 'Calmar luz' : 'Destellar') : opened ? 'Cerrar tapa' : 'Abrir tapa'}
        </button>
      </div>

      {/* Editorial caption strip on Desktop (hidden on mobile so 3D stage + controls fit together with zero scroll) */}
      <div className="hidden border-t border-current/10 px-4 py-3 md:block">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-serif-editorial text-xl leading-none">{meta.title}</p>
          <span className="text-[10.5px] tracking-wide opacity-55">
            {seal.symbol} {seal.label}
          </span>
        </div>
        {message.trim() ? (
          <p className="font-serif-editorial mt-1.5 line-clamp-2 text-sm leading-snug opacity-85">
            “{message.trim()}”
          </p>
        ) : (
          <p className="mt-1 text-[11px] leading-snug opacity-55">
            Tu dedicatoria queda sellada dentro de esta pieza bajo el árbol.
          </p>
        )}
      </div>
    </div>
  );
}
