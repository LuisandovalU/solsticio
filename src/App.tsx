import { Suspense, lazy, useEffect } from 'react';
import { Toaster } from 'sonner';
import { SolsticioCanvas } from './components/canvas/SolsticioCanvas';
import { StudioOverlay } from './components/ui/StudioOverlay';
import { HowItWorksModal } from './components/ui/HowItWorksModal';

// On-demand modals stay out of the initial chunk: the tree and dock paint
// without parsing gift-creation / inbox / customizer code on mobile CPUs.
const LeaveGiftModal = lazy(() =>
  import('./components/ui/LeaveGiftModal').then((m) => ({ default: m.LeaveGiftModal })),
);
const GiftCardModal = lazy(() =>
  import('./components/ui/GiftCardModal').then((m) => ({ default: m.GiftCardModal })),
);
const OwnerInboxModal = lazy(() =>
  import('./components/ui/OwnerInboxModal').then((m) => ({ default: m.OwnerInboxModal })),
);
const CreateTreeModal = lazy(() =>
  import('./components/ui/CreateTreeModal').then((m) => ({ default: m.CreateTreeModal })),
);
import { useSolsticioStore } from './store/useSolsticioStore';
import { ATMOSPHERE_META } from './types/solsticio';
import { soundEngine } from './utils/soundEngine';
import { useSupabaseSync } from './hooks/useSupabaseSync';

export function App() {
  useSupabaseSync();

  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const introComplete = useSolsticioStore((s) => s.introComplete);
  const setIntroComplete = useSolsticioStore((s) => s.setIntroComplete);

  // Safety fallback in case WebGL tab starts backgrounded so UI never remains permanently hidden
  useEffect(() => {
    if (introComplete) return;
    const fallback = window.setTimeout(() => setIntroComplete(true), 3200);
    return () => window.clearTimeout(fallback);
  }, [introComplete, setIntroComplete]);

  // First-time visitor welcome: let them admire the 3D tree for ~2.6s after intro, then show "Cómo funciona" once
  useEffect(() => {
    if (!introComplete) return;
    try {
      if (window.localStorage.getItem('saveourdate-seen-guide-v1') === '1') return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      const s = useSolsticioStore.getState();
      if (
        !s.selectedGiftId &&
        !s.isLeaveGiftOpen &&
        !s.isCreateTreeOpen &&
        !s.isOwnerInboxOpen &&
        !s.isHowItWorksOpen
      ) {
        s.setHowItWorksOpen(true);
      }
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [introComplete]);

  // Lazy unlock Tone.js audio context on first organic user gesture
  useEffect(() => {
    const unlock = () => {
      void soundEngine.ensureReady();
      const orientation = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      };
      if (
        typeof DeviceOrientationEvent !== 'undefined' &&
        typeof orientation.requestPermission === 'function'
      ) {
        void orientation.requestPermission().catch(() => undefined);
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <main
      style={{ backgroundColor: ATMOSPHERE_META[atmosphere].bgHex }}
      className="relative h-[100dvh] w-screen overflow-hidden transition-colors duration-700"
    >
      {/* Full-bleed WebGL Sculptural Installation */}
      <SolsticioCanvas />

      {/* Tactile Analog SVG Paper Grain Overlay (3% opacity) */}
      <div className="editorial-grain" aria-hidden="true" />

      {/* Minimalist Floating Editorial UI & Dock */}
      <StudioOverlay />

      {/* Spring-Animated Gift Creation, Inspection & Owner Moderation Modals */}
      <Suspense fallback={null}>
        <LeaveGiftModal />
        <GiftCardModal />
        <OwnerInboxModal />
        <CreateTreeModal />
      </Suspense>
      <HowItWorksModal />

      {/* Stackable Editorial Notifications */}
      <Toaster
        position="bottom-center"
        offset={228}
        mobileOffset={196}
        theme={atmosphere === 'marfil' ? 'light' : 'dark'}
        toastOptions={{
          style: {
            borderRadius: '18px',
            backdropFilter: 'blur(16px)',
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
    </main>
  );
}

export default App;
