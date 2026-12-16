import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  CircleHelp,
  Eye,
  EyeOff,
  Gift,
  Lightbulb,
  MoreHorizontal,
  Music,
  Plus,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  ATMOSPHERE_META,
  EDITION_META,
  type AtmosphereMode,
  type TreeEdition,
} from '../../types/solsticio';
import {
  recycleExistingGiftsAsRain,
  shakeAllGiftBodies,
} from '../../utils/physicsRegistry';
import { soundEngine } from '../../utils/soundEngine';
import { exportEditorialPoster } from '../../utils/posterExport';
import { GoogleMark, UserAvatar } from './GoogleAuthButton';
import { SolsticioLockup } from './SolsticioLockup';
import { CREATOR_CREDITS, InstagramIcon } from './HowItWorksModal';
import { isTreeTimeLocked } from '../../utils/moderationUtils';
import { ShareStorySheet } from './ShareStorySheet';
import { ShareLinkPill } from './ShareLinkPill';

const ATMOSPHERES: AtmosphereMode[] = ['marfil', 'ocaso', 'solsticio'];
const EDITIONS: TreeEdition[] = ['gres', 'cristal', 'obsidiana'];

const ATMOSPHERE_TITLES: Record<AtmosphereMode, string> = {
  marfil: 'Galería de Día — marfil cálido y sombras suaves',
  ocaso: 'Ocaso — resplandor crepuscular',
  solsticio: 'Noche de Gala — bloom intenso y nieve fina',
};

export function StudioOverlay() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const lightsMode = useSolsticioStore((s) => s.lightsMode);
  const snowEnabled = useSolsticioStore((s) => s.snowEnabled);
  const ambientMusicEnabled = useSolsticioStore((s) => s.ambientMusicEnabled);
  const muted = useSolsticioStore((s) => s.muted);
  const gifts = useSolsticioStore((s) => s.gifts);
  const pendingGifts = useSolsticioStore((s) => s.pendingGifts);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const isLeaveGiftOpen = useSolsticioStore((s) => s.isLeaveGiftOpen);
  const isOwnerInboxOpen = useSolsticioStore((s) => s.isOwnerInboxOpen);
  const isCreateTreeOpen = useSolsticioStore((s) => s.isCreateTreeOpen);
  const isHowItWorksOpen = useSolsticioStore((s) => s.isHowItWorksOpen);
  const introComplete = useSolsticioStore((s) => s.introComplete);

  const setAtmosphere = useSolsticioStore((s) => s.setAtmosphere);
  const setEdition = useSolsticioStore((s) => s.setEdition);
  const toggleLightsMode = useSolsticioStore((s) => s.toggleLightsMode);
  const toggleSnow = useSolsticioStore((s) => s.toggleSnow);
  const setAmbientMusicEnabled = useSolsticioStore((s) => s.setAmbientMusicEnabled);
  const toggleMuted = useSolsticioStore((s) => s.toggleMuted);
  const setLeaveGiftOpen = useSolsticioStore((s) => s.setLeaveGiftOpen);
  const setOwnerInboxOpen = useSolsticioStore((s) => s.setOwnerInboxOpen);
  const setCreateTreeOpen = useSolsticioStore((s) => s.setCreateTreeOpen);
  const setHowItWorksOpen = useSolsticioStore((s) => s.setHowItWorksOpen);
  const triggerShake = useSolsticioStore((s) => s.triggerShake);
  const triggerPulse = useSolsticioStore((s) => s.triggerPulse);
  const spawnSecretShowerGift = useSolsticioStore((s) => s.spawnSecretShowerGift);

  const [isShakingAnim, setIsShakingAnim] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [uiEntranceSettled, setUiEntranceSettled] = useState(false);
  const [isShowerActive, setIsShowerActive] = useState(false);
  const [isCinemaMode, setIsCinemaMode] = useState(false);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const lastShowerAtRef = useRef(0);
  const dockMagnetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!introComplete) return;
    const timer = window.setTimeout(() => setUiEntranceSettled(true), 1150);
    return () => window.clearTimeout(timer);
  }, [introComplete]);

  const isLightMode = atmosphere === 'marfil';
  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);
  const timeLocked = isTreeTimeLocked(activeTree.unlockAt);

  const textPrimary = isLightMode ? 'text-[#191917]' : 'text-[#f3efe7]';
  const glassSurface = isLightMode
    ? 'bg-[#f8f7f3]/76 border-[#191917]/10 text-[#191917] shadow-[0_8px_30px_rgba(24,23,20,0.06)]'
    : 'bg-[#121620]/66 border-white/12 text-[#f3efe7] shadow-[0_12px_36px_rgba(0,0,0,0.38)]';
  const activePillBg = isLightMode
    ? 'bg-[#191917] text-[#f7f5ef]'
    : 'bg-[#e8d3a6] text-[#141519]';
  const iconBtnHover = isLightMode ? 'hover:bg-[#191917]/8' : 'hover:bg-white/10';

  const handleAtmosphereChange = (mode: AtmosphereMode) => {
    if (mode === atmosphere) return;
    setAtmosphere(mode);
    void soundEngine.playAtmosphereShift();
  };

  const handleEditionChange = (ed: TreeEdition) => {
    if (ed === edition) return;
    setEdition(ed);
    void soundEngine.playEditionPulse();
  };

  const handleAmbientToggle = async () => {
    const next = !ambientMusicEnabled;
    setAmbientMusicEnabled(next);
    await soundEngine.setAmbientMusic(next);
    toast(next ? 'Paisaje sonoro de invierno activado' : 'Paisaje sonoro en pausa', {
      description: next
        ? 'Acordes generativos y destellos de celesta en vivo.'
        : 'Los sonidos físicos de colisión permanecen activos.',
    });
  };

  const handleMuteToggle = () => {
    const nextMuted = !muted;
    toggleMuted();
    soundEngine.setMuted(nextMuted);
  };

  const handleSecretGiftShower = useCallback(() => {
    const now = performance.now();
    if (now - lastShowerAtRef.current < 1600) return;
    lastShowerAtRef.current = now;

    setIsShowerActive(true);
    triggerPulse();
    void soundEngine.playGiftShowerCascade();

    const currentCount = useSolsticioStore.getState().gifts.length;
    if (currentCount < 12) {
      const toSpawn = Math.min(4, 12 - currentCount);
      for (let i = 0; i < toSpawn; i++) {
        window.setTimeout(() => {
          spawnSecretShowerGift(i * 0.28);
        }, i * 210);
      }
      toast('✦ Lluvia de regalos', {
        description: 'Nuevas ofrendas de invierno descienden desde la aurora.',
      });
    } else {
      recycleExistingGiftsAsRain(4);
      toast('✦ Lluvia de regalos', {
        description: 'Las ofrendas se elevan y vuelven a llover sobre el terrazo.',
      });
    }

    window.setTimeout(() => setIsShowerActive(false), 1250);
  }, [spawnSecretShowerGift, triggerPulse]);

  useEffect(() => {
    if (!introComplete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape' && isCinemaMode) {
        setIsCinemaMode(false);
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        const state = useSolsticioStore.getState();
        if (
          !state.isLeaveGiftOpen &&
          !state.selectedGiftId &&
          !state.isOwnerInboxOpen &&
          !state.isCreateTreeOpen
        ) {
          setIsCinemaMode((v) => !v);
        }
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        const state = useSolsticioStore.getState();
        if (
          !state.isLeaveGiftOpen &&
          !state.selectedGiftId &&
          !state.isOwnerInboxOpen &&
          !state.isCreateTreeOpen
        ) {
          handleSecretGiftShower();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [introComplete, isCinemaMode, handleSecretGiftShower]);

  const handleShake = () => {
    setIsShakingAnim(true);
    triggerShake();
    shakeAllGiftBodies();
    void soundEngine.playTreeShakeCascade();
    setTimeout(() => setIsShakingAnim(false), 620);
  };

  const handleExportPoster = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const ok = await exportEditorialPoster({
        atmosphere,
        edition,
        giftCount: gifts.length,
      });
      if (ok) {
        toast.success('Postal editorial 4:5 descargada', {
          description: `Edición ${EDITION_META[edition].label} · ${ATMOSPHERE_META[atmosphere].label} (1080×1350 PNG)`,
        });
      } else {
        toast.error('No se pudo capturar el lienzo 3D');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = () => {
    setIsMobileToolsOpen(false);
    setIsShareOpen(true);
  };

  const handleCreateOwnTree = () => {
    setCreateTreeOpen(true);
  };

  const plaqueCount = `N.º ${String(gifts.length).padStart(2, '0')} ${
    gifts.length === 1 ? 'Regalo' : 'Regalos'
  }`;

  const headerVisible = introComplete && !isCinemaMode && !isCreateTreeOpen;
  const dockHidden =
    !introComplete ||
    isCinemaMode ||
    Boolean(
      selectedGiftId ||
        isLeaveGiftOpen ||
        isOwnerInboxOpen ||
        isCreateTreeOpen ||
        isHowItWorksOpen
    );
  const editorialEase: [number, number, number, number] = [0.22, 1, 0.36, 1];

  return (
    <>
      {/* SURREALIST ANAMORPHIC CONTEMPLATION LETTERBOX BARS */}
      <AnimatePresence>
        {isCinemaMode && (
          <>
            <motion.div
              key="cinema-bar-top"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 28, opacity: 0.88 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.65, ease: editorialEase }}
              className="pointer-events-none fixed inset-x-0 top-0 z-30 bg-[#05060a]"
            />
            <motion.div
              key="cinema-bar-bottom"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 28, opacity: 0.88 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.65, ease: editorialEase }}
              className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-[#05060a]"
            />
            <motion.button
              key="cinema-exit-pill"
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              onClick={() => setIsCinemaMode(false)}
              className={`fixed bottom-10 left-1/2 z-40 flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-medium tracking-widest uppercase opacity-60 backdrop-blur-xl transition-opacity hover:opacity-100 ${glassSurface}`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>Salir de Contemplación (Esc)</span>
            </motion.button>
          </>
        )}
      </AnimatePresence>

      {/* TOP FLOATING EDITORIAL HEADER */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col items-center gap-3 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] sm:px-9 sm:pt-6 lg:flex-row lg:items-start lg:justify-between">
        {/* Brand lockup: Bodoni de orfebrería, placa y caligrafía */}
        <div
          className={`${
            headerVisible ? 'pointer-events-auto' : 'pointer-events-none'
          } flex w-full flex-col items-center lg:w-auto lg:items-start`}
        >
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={headerVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
            transition={{
              duration: uiEntranceSettled ? 0.45 : 0.65,
              delay: uiEntranceSettled ? 0 : 0.02,
              ease: editorialEase,
            }}
          >
            <SolsticioLockup
              light={isLightMode}
              countLabel={plaqueCount}
              timeLocked={timeLocked}
              showerActive={isShowerActive}
              onSecret={handleSecretGiftShower}
            />
          </motion.div>

          {/* Architectural Museum Exhibition Telemetry */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={headerVisible ? { opacity: 0.48 } : { opacity: 0 }}
            transition={{
              duration: 0.7,
              delay: uiEntranceSettled ? 0 : 0.28,
              ease: editorialEase,
            }}
            className={`mt-2 hidden items-center gap-2 text-[9.5px] font-medium tracking-[0.22em] uppercase lg:flex ${textPrimary}`}
          >
            <span>66°33′N</span>
            <span className="opacity-40">·</span>
            <span>ESCULTURA CINÉTICA SONORA</span>
            <span className="opacity-40">·</span>
            <span>EDICIÓN {EDITION_META[edition].label.toUpperCase()}</span>
          </motion.div>
        </div>

        {/* Right Controls: Atmosphere Pill (Beat 3) + Utility & Identity Controls (Beat 4) */}
        <div
          className={`${
            headerVisible ? 'pointer-events-auto' : 'pointer-events-none'
          } flex w-full flex-wrap items-center justify-center gap-2 sm:gap-2.5 lg:w-auto lg:justify-end`}
        >
          {/* 3-Atmosphere Animated Segmented Pill */}
          <motion.div
            role="tablist"
            aria-label="Atmósfera de iluminación"
            initial={{ opacity: 0, y: -12 }}
            animate={headerVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
            transition={{
              duration: uiEntranceSettled ? 0.45 : 0.62,
              delay: uiEntranceSettled ? 0 : 0.23,
              ease: editorialEase,
            }}
            className={`flex items-center rounded-full border p-1 backdrop-blur-xl transition-colors duration-500 ${glassSurface}`}
          >
            {ATMOSPHERES.map((mode) => {
              const active = atmosphere === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={ATMOSPHERE_TITLES[mode]}
                  onClick={() => handleAtmosphereChange(mode)}
                  className={`relative cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium tracking-wide transition-colors sm:px-3.5 ${
                    active ? '' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="atmosphere-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className={`absolute inset-0 rounded-full ${activePillBg}`}
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      active
                        ? isLightMode
                          ? 'text-[#f7f5ef]'
                          : 'text-[#141519]'
                        : ''
                    }`}
                  >
                    {ATMOSPHERE_META[mode].label}
                  </span>
                </button>
              );
            })}
          </motion.div>

          {/* Frosted Glass Circular Utility Buttons + Mobile Tools Drawer + Identity */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={headerVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
            transition={{
              duration: uiEntranceSettled ? 0.45 : 0.62,
              delay: uiEntranceSettled ? 0 : 0.34,
              ease: editorialEase,
            }}
            className="relative flex flex-wrap items-center justify-center gap-1.5"
          >
            {/* Desktop-only expanded utility icons; on mobile (< lg) tucked into the sleek '...' menu */}
            <div className="hidden items-center gap-1.5 lg:flex">
              <button
                type="button"
                onClick={() => setIsCinemaMode(true)}
                title="Modo Contemplación Surrealista (tecla H)"
                aria-label="Activar Modo Contemplación"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover}`}
              >
                <Eye className="h-4 w-4" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleLightsMode();
                  void soundEngine.playEditionPulse();
                }}
                title={
                  lightsMode === 'navidenas'
                    ? 'Luces navideñas multicolor activas (toca para blanco cálido)'
                    : 'Luces blancas cálidas activas (toca para multicolor navideño)'
                }
                aria-label="Cambiar modo de luces navideñas"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover} ${
                  lightsMode === 'navidenas'
                    ? isLightMode
                      ? 'ring-1 ring-[#b81d24]/45 text-[#9e1b22]'
                      : 'border-[#e8d3a6]/45 bg-[#e8d3a6]/14 text-[#ffd98e]'
                    : 'opacity-80'
                }`}
              >
                <Lightbulb className="h-4 w-4" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={toggleSnow}
                title={snowEnabled ? 'Ocultar nieve' : 'Activar nieve'}
                aria-label="Alternar nieve volumétrica"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover} ${
                  snowEnabled ? 'ring-1 ring-current/25' : 'opacity-55'
                }`}
              >
                <Snowflake className="h-4 w-4" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                onClick={handleAmbientToggle}
                title={
                  ambientMusicEnabled
                    ? 'Pausar música ambiental'
                    : 'Activar música ambiental'
                }
                aria-label="Alternar paisaje sonoro ambiental"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover} ${
                  ambientMusicEnabled
                    ? isLightMode
                      ? 'bg-[#191917] text-[#f7f5ef]'
                      : 'border-[#e8d3a6]/50 bg-[#e8d3a6]/20 text-[#f3dfb4]'
                    : 'opacity-75'
                }`}
              >
                <Music className="h-4 w-4" strokeWidth={1.7} />
              </button>

              <button
                type="button"
                onClick={handleMuteToggle}
                title={muted ? 'Activar sonido' : 'Silenciar audio'}
                aria-label="Silenciar o activar sonido"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover} ${
                  muted ? 'opacity-50' : ''
                }`}
              >
                {muted ? (
                  <VolumeX className="h-4 w-4" strokeWidth={1.7} />
                ) : (
                  <Volume2 className="h-4 w-4" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                onClick={handleExportPoster}
                disabled={isExporting}
                title="Exportar Postal Editorial 4:5 (1080×1350 PNG)"
                aria-label="Exportar Postal 4:5"
                className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover} disabled:opacity-45`}
              >
                <Camera className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span className="text-[11px] font-medium tracking-wider uppercase">
                  Postal 4:5
                </span>
              </button>
            </div>

            {/* Public-link pill (desktop header, next to POSTAL 4:5 / BANDEJA / profile) */}
            <div className="hidden lg:block">
              <ShareLinkPill light={isLightMode} onOpenStory={handleShare} />
            </div>

            {/* Mobile compact tools menu trigger */}
            <button
              type="button"
              onClick={() => setIsMobileToolsOpen((v) => !v)}
              aria-label="Más opciones"
              aria-expanded={isMobileToolsOpen}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all lg:hidden ${glassSurface} ${iconBtnHover}`}
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={() => setHowItWorksOpen(true)}
              title="Cómo funciona SaveOurDate"
              aria-label="Cómo funciona"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover}`}
            >
              <CircleHelp className="h-4 w-4" strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              title="Compartir en historias"
              aria-label="Compartir en historias"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover}`}
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>

            {/* Mobile dropdown tools panel */}
            <AnimatePresence>
              {isMobileToolsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className={`absolute top-11 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border p-1.5 backdrop-blur-2xl lg:hidden ${glassSurface}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      toggleLightsMode();
                      void soundEngine.playEditionPulse();
                    }}
                    aria-label="Cambiar modo de luces navideñas"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover}`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleSnow}
                    aria-label="Alternar nieve"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover} ${
                      snowEnabled ? '' : 'opacity-45'
                    }`}
                  >
                    <Snowflake className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleAmbientToggle}
                    aria-label="Música ambiental"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover} ${
                      ambientMusicEnabled ? 'text-[#e8d3a6]' : 'opacity-70'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleMuteToggle}
                    aria-label="Silenciar"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover}`}
                  >
                    {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileToolsOpen(false);
                      void handleExportPoster();
                    }}
                    aria-label="Postal 4:5"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover}`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileToolsOpen(false);
                      setIsCinemaMode(true);
                    }}
                    aria-label="Modo Contemplación"
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${iconBtnHover}`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Owner-Only Spoiler-Free Moderation Inbox Button */}
            {isOwner && (
              <button
                type="button"
                onClick={() => setOwnerInboxOpen(true)}
                title="Bandeja de aprobación sin spoiler y generador de invitaciones VIP"
                aria-label="Abrir bandeja del anfitrión"
                className={`relative flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 backdrop-blur-xl transition-all ${
                  pendingGifts.length > 0
                    ? isLightMode
                      ? 'border-[#191917] bg-[#191917] text-[#f8f6f0]'
                      : 'border-[#e8d3a6]/60 bg-[#e8d3a6]/20 text-[#f3dfb4]'
                    : `${glassSurface} ${iconBtnHover}`
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span className="text-[11px] font-medium tracking-wider uppercase">
                  Bandeja
                </span>
                {pendingGifts.length > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d8b777] px-1 text-[10px] font-bold text-[#141519] tabular-nums">
                    {pendingGifts.length}
                  </span>
                )}
              </button>
            )}

            {/* 1-Tap Google Identity / Create My Tree Pill */}
            {!authUser ? (
              <button
                type="button"
                onClick={handleCreateOwnTree}
                title="Entrar y crear mi árbol"
                aria-label="Entrar y crear mi árbol"
                className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover}`}
              >
                <GoogleMark className="h-3.5 w-3.5" />
                <span className="text-[11px] font-medium tracking-wider uppercase">
                  Entrar
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  isOwner ? setOwnerInboxOpen(true) : handleCreateOwnTree()
                }
                title={
                  isOwner
                    ? `${authUser.name} · Gestionar mi árbol`
                    : `${authUser.name} · Crear mi propio árbol`
                }
                aria-label="Perfil y árbol personal"
                className={`flex h-9 cursor-pointer items-center gap-2 rounded-full border pr-3 pl-1.5 backdrop-blur-xl transition-all ${glassSurface} ${iconBtnHover}`}
              >
                <UserAvatar
                  name={authUser.name}
                  avatarUrl={authUser.avatarUrl}
                  sizeClass="h-6 w-6 text-[10px]"
                />
                <span className="max-w-24 truncate text-xs font-medium">
                  {authUser.name.split(' ')[0]}
                </span>
                {!isOwner && <Plus className="h-3 w-3 opacity-70" />}
              </button>
            )}
          </motion.div>
        </div>

        {/* Mobile floating share-link pill: below the header controls, clear of the
            Marfil / Ocaso / Solsticio selector and of the tree/dock below. */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={headerVisible ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
          transition={{
            duration: uiEntranceSettled ? 0.45 : 0.62,
            delay: uiEntranceSettled ? 0 : 0.42,
            ease: editorialEase,
          }}
          className={`${
            headerVisible ? 'pointer-events-auto' : 'pointer-events-none'
          } flex w-full justify-center lg:hidden`}
        >
          <ShareLinkPill light={isLightMode} mobile onOpenStory={handleShare} />
        </motion.div>
      </header>

      {/* VERTICAL ARCHITECTURAL GALLERY SPINES (Wide Desktop Only) */}
      <motion.aside
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={headerVisible ? { opacity: 0.34 } : { opacity: 0 }}
        transition={{ duration: 0.8, delay: uiEntranceSettled ? 0 : 0.5 }}
        className={`pointer-events-none fixed top-1/2 left-7 z-20 hidden -translate-y-1/2 flex-col items-center gap-4 xl:flex ${textPrimary}`}
      >
        <span className="h-12 w-px bg-current/40" />
        <span
          style={{ writingMode: 'vertical-rl' }}
          className="rotate-180 text-[9.5px] font-medium tracking-[0.26em] uppercase"
        >
          SAVEOURDATE · INSTALACIÓN DE LUZ & FÍSICA · MMXXVI
        </span>
        <span className="h-12 w-px bg-current/40" />
      </motion.aside>

      {/* SUBTLE CORNER AUTHOR SIGNATURE & QUICK '?' HELP PILL (Bottom-Right on Desktop) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={dockHidden ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: uiEntranceSettled ? 0 : 0.62 }}
        className={`${
          dockHidden ? 'pointer-events-none' : 'pointer-events-auto'
        } fixed right-6 bottom-6 z-30 hidden items-center gap-2 lg:flex`}
      >
        <a
          href={CREATOR_CREDITS.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`Desarrollado por ${CREATOR_CREDITS.name} (@${CREATOR_CREDITS.instagramHandle})`}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10.5px] font-medium opacity-70 backdrop-blur-xl transition-opacity hover:opacity-100 ${glassSurface}`}
        >
          <span>Desarrollado por {CREATOR_CREDITS.name}</span>
          <span className="opacity-40">·</span>
          <InstagramIcon className="h-3 w-3" />
          <span>@{CREATOR_CREDITS.instagramHandle}</span>
        </a>
        <button
          type="button"
          onClick={() => setHowItWorksOpen(true)}
          title="Cómo funciona"
          aria-label="Abrir guía Cómo funciona"
          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border opacity-75 backdrop-blur-xl transition-opacity hover:opacity-100 ${glassSurface}`}
        >
          <CircleHelp className="h-4 w-4" strokeWidth={1.85} />
        </button>
      </motion.div>

      {/* BOTTOM FLOATING SCULPTURAL EDITION (Beat 5) & ACTION DOCK (Beat 6) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2.5 px-3 sm:bottom-7">
        {/* Sculptural Tree Edition Switcher Pill */}
        <motion.div
          role="tablist"
          aria-label="Edición escultórica del árbol"
          initial={{ opacity: 0, y: 18 }}
          animate={dockHidden ? { opacity: 0, y: 20 } : { opacity: 1, y: 0 }}
          transition={
            uiEntranceSettled
              ? { type: 'spring', stiffness: 330, damping: 28 }
              : { duration: 0.65, delay: dockHidden ? 0 : 0.44, ease: editorialEase }
          }
          className={`${
            dockHidden ? 'pointer-events-none' : 'pointer-events-auto'
          } flex items-center gap-0.5 rounded-full border p-1 backdrop-blur-xl transition-colors duration-500 ${glassSurface}`}
        >
          <span className="micro-label hidden pr-2 pl-3 opacity-55 sm:inline">
            Edición
          </span>
          {EDITIONS.map((ed) => {
            const active = edition === ed;
            return (
              <button
                key={ed}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleEditionChange(ed)}
                className={`relative cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                  active ? '' : 'opacity-70 hover:opacity-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="edition-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className={`absolute inset-0 rounded-full ${
                      isLightMode
                        ? 'bg-[#191917]/10'
                        : 'border border-[#e8d3a6]/30 bg-white/12'
                    }`}
                  />
                )}
                <span className="relative z-10">{EDITION_META[ed].label}</span>
              </button>
            );
          })}
        </motion.div>

        {/* Main Primary & Secondary Action Dock */}
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.97 }}
          animate={
            dockHidden
              ? { opacity: 0, y: 24, scale: 0.98 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          transition={
            uiEntranceSettled
              ? { type: 'spring', stiffness: 330, damping: 28 }
              : { duration: 0.68, delay: dockHidden ? 0 : 0.56, ease: editorialEase }
          }
          className={`${
            dockHidden ? 'pointer-events-none' : 'pointer-events-auto'
          } max-w-[calc(100vw-20px)] rounded-full border p-1 backdrop-blur-2xl transition-colors duration-500 sm:p-1.5 ${glassSurface}`}
        >
          <div
            ref={dockMagnetRef}
            onPointerMove={(event) => {
              const node = dockMagnetRef.current;
              if (!node) return;
              const bounds = node.getBoundingClientRect();
              const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 12;
              const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 8;
              node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            }}
            onPointerLeave={() => {
              if (dockMagnetRef.current) dockMagnetRef.current.style.transform = 'translate3d(0, 0, 0)';
            }}
            className="flex items-center gap-1 transition-transform duration-200 ease-out sm:gap-2"
          >
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              void soundEngine.ensureReady();
              setLeaveGiftOpen(true);
            }}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium tracking-wide transition-colors sm:gap-2 sm:px-6 sm:py-2.5 sm:text-sm ${
              isLightMode
                ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2c2b27]'
                : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]'
            }`}
          >
            <Gift className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.8} />
            <span className="sm:hidden">Regalar</span>
            <span className="hidden sm:inline">Dejar un regalo</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.94 }}
            animate={
              isShakingAnim ? { rotate: [0, -6, 6, -4, 4, 0] } : { rotate: 0 }
            }
            transition={{ duration: 0.5 }}
            onClick={handleShake}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-colors sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm ${iconBtnHover}`}
          >
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.7} />
            <span>Agitar</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleCreateOwnTree}
            className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-colors sm:gap-1.5 sm:px-4 sm:py-2.5 sm:text-sm ${iconBtnHover}`}
          >
            {isOwner ? (
              <>
                <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.7} />
                <span className="sm:hidden">Editar</span>
                <span className="hidden sm:inline">Personalizar</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.7} />
                <span className="sm:hidden">Mi árbol</span>
                <span className="hidden sm:inline">Crear mi árbol</span>
              </>
            )}
          </motion.button>
          </div>
        </motion.div>
      </div>

      <ShareStorySheet open={isShareOpen} onClose={() => setIsShareOpen(false)} />
    </>
  );
}
