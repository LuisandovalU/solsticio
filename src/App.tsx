import { useEffect } from 'react';
import { Toaster } from 'sonner';
import { SolsticioCanvas } from './components/canvas/SolsticioCanvas';
import { StudioOverlay } from './components/ui/StudioOverlay';
import { LeaveGiftModal } from './components/ui/LeaveGiftModal';
import { GiftCardModal } from './components/ui/GiftCardModal';
import { OwnerInboxModal } from './components/ui/OwnerInboxModal';
import { CreateTreeModal } from './components/ui/CreateTreeModal';
import { HowItWorksModal } from './components/ui/HowItWorksModal';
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
      <LeaveGiftModal />
      <GiftCardModal />
      <OwnerInboxModal />
      <CreateTreeModal />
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
