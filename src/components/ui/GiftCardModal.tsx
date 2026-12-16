import { useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Check, Lock, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { GIFT_ARCHETYPE_META, WAX_SEALS } from '../../types/solsticio';
import { nudgeSingleGift } from '../../utils/physicsRegistry';
import { soundEngine } from '../../utils/soundEngine';
import { UserAvatar } from './GoogleAuthButton';
import {
  GIFT_SURPRISE_LABEL,
  formatUnlockDateEditorial,
  isSenderHidden,
} from '../../utils/moderationUtils';

export function GiftCardModal() {
  const gifts = useSolsticioStore((s) => s.gifts);
  const selectedGiftId = useSolsticioStore((s) => s.selectedGiftId);
  const selectGift = useSolsticioStore((s) => s.selectGift);
  const navigateGift = useSolsticioStore((s) => s.navigateGift);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const deleteApprovedGift = useSolsticioStore((s) => s.deleteApprovedGift);

  const activeIndex = gifts.findIndex((g) => g.id === selectedGiftId);
  const activeGift = activeIndex >= 0 ? gifts[activeIndex] : null;
  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);

  const stepGift = useCallback(
    (dir: 1 | -1) => {
      const nextId = navigateGift(dir);
      if (nextId) {
        const nextGift = useSolsticioStore
          .getState()
          .gifts.find((g) => g.id === nextId);
        nudgeSingleGift(nextId);
        if (nextGift) {
          void soundEngine.playGiftOpen(nextGift.archetype);
        }
      }
    },
    [navigateGift]
  );

  // Refined editorial confetti burst matching the exact gift paper, ribbon & champagne gold
  useEffect(() => {
    if (!activeGift) return;

    try {
      void confetti({
        particleCount: 38,
        spread: 58,
        startVelocity: 24,
        gravity: 0.85,
        scalar: 0.78,
        ticks: 165,
        origin: { x: 0.5, y: 0.62 },
        colors: [activeGift.bodyColor, activeGift.accentColor, '#d8b777', '#f5efe2'],
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore in headless environments without 2D canvas worker
    }
  }, [activeGift]);

  // Keyboard navigation: ArrowLeft, ArrowRight, Escape
  useEffect(() => {
    if (!activeGift) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        selectGift(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepGift(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepGift(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGift, selectGift, stepGift]);

  const handleOwnerDelete = async () => {
    if (!activeGift) return;
    const sender = activeGift.sender;
    const res = await deleteApprovedGift(activeGift.id);
    if (res.ok) {
      toast(`Regalo de ${sender} eliminado del árbol`);
    } else {
      toast.error(res.error ?? 'No se pudo eliminar el regalo.');
    }
  };

  const isLight = atmosphere === 'marfil';
  const cardSurface = isLight
    ? 'bg-[#faf8f3]/88 text-[#191917] border-[#191917]/14 shadow-[0_20px_60px_rgba(24,22,18,0.14)]'
    : 'bg-[#11151f]/84 text-[#f4f0e8] border-white/14 shadow-[0_24px_70px_rgba(0,0,0,0.55)]';

  const isSealedCapsule = Boolean(
    activeGift && (activeGift.isLocked || activeGift.message === null)
  );

  // Sender mystery: while sealed (or if the sender chose anonymity) never reveal name/avatar publicly.
  const hideSender = isSenderHidden(activeGift);
  const senderLabel = hideSender ? GIFT_SURPRISE_LABEL : activeGift?.sender;

  return (
    <AnimatePresence>
      {activeGift && (
        <motion.div
          key="gift-card-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={() => selectGift(null)}
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/10 p-4 backdrop-blur-[2px] sm:items-center sm:justify-end sm:pr-10 md:pr-16"
        >
          <motion.article
            key={activeGift.id}
            role="dialog"
            aria-modal="true"
            aria-label={
              hideSender ? 'Tarjeta de regalo sorpresa' : `Tarjeta de regalo de ${senderLabel}`
            }
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-md rounded-3xl border p-6 backdrop-blur-2xl sm:p-8 ${cardSurface}`}
          >
            {/* Blind-debossed Haute-Papeterie inner letterpress frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-current/[0.08]"
            />

            {/* Top Bar: Sculpted Wax Seal Medallion + Ex-Libris Catalog Number + Close */}
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  style={{
                    backgroundColor: WAX_SEALS[activeGift.seal].waxHex,
                    boxShadow:
                      'inset 0 1px 2px rgba(255,255,255,0.35), inset 0 -2px 4px rgba(0,0,0,0.45), 0 4px 12px rgba(0,0,0,0.28)',
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-sm text-[#fbf6ec]"
                >
                  {WAX_SEALS[activeGift.seal].symbol}
                </span>
                <div className="flex flex-col">
                  <span className="micro-label opacity-80">
                    EX-LIBRIS · {WAX_SEALS[activeGift.seal].label}
                  </span>
                  <span className="text-[10.5px] tracking-wider uppercase opacity-50">
                    Obra N.º {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(gifts.length).padStart(2, '0')} ·{' '}
                    {GIFT_ARCHETYPE_META[activeGift.archetype]?.cardLabel ?? 'Pieza'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {isOwner && (
                  <button
                    type="button"
                    onClick={handleOwnerDelete}
                    title="Eliminar este regalo de mi árbol"
                    aria-label="Eliminar regalo"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-red-500/25 text-red-400 opacity-75 transition-opacity hover:bg-red-500/10 hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => selectGift(null)}
                  aria-label="Cerrar tarjeta"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-current/15 opacity-70 transition-opacity hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Ornamental Letterpress Divider */}
            <div className="my-5 flex items-center gap-3 opacity-30">
              <div className="h-px flex-1 bg-current" />
              <span className="text-[10px]">✦</span>
              <div className="h-px flex-1 bg-current" />
            </div>

            {/* Protagonist Dedication Quote OR Server-Sealed Time Capsule */}
            {isSealedCapsule ? (
              <div className="rounded-2xl border border-[#d8b777]/30 bg-[#d8b777]/[0.07] p-5 text-center">
                <Lock className="mx-auto h-5 w-5 text-[#d8b777]" />
                <p className="font-serif-editorial mt-2 text-2xl leading-snug">
                  Carta sellada hasta el{' '}
                  {formatUnlockDateEditorial(
                    activeGift.unlockAt ?? activeTree.unlockAt
                  ) || '25 de diciembre'}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed opacity-65">
                  El mensaje permanece resguardado en el servidor y se abrirá
                  automáticamente cuando llegue la fecha de apertura.
                </p>
              </div>
            ) : (
              <blockquote className="font-serif-editorial text-2xl leading-[1.28] sm:text-[1.85rem]">
                “{activeGift.message}”
              </blockquote>
            )}

            {/* Verified Sender Signature (hidden while sealed/anonymous) + AI Verified Badge + Color Swatches */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {!hideSender && (
                  <>
                    <UserAvatar
                      name={activeGift.sender}
                      avatarUrl={activeGift.senderAvatar}
                      sizeClass="h-8 w-8 text-xs"
                    />
                    <div>
                      <p className="font-serif-editorial text-xl leading-none italic opacity-90">
                        — {activeGift.sender}
                      </p>
                      {activeGift.aiVerified && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] opacity-55">
                          <Check className="h-2.5 w-2.5" />
                          <span>Identidad & mensaje verificados</span>
                        </span>
                      )}
                    </div>
                  </>
                )}
                {hideSender && (
                  <p className="font-serif-editorial text-lg leading-none italic opacity-75">
                    {GIFT_SURPRISE_LABEL}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5" title="Colores de la pieza">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-current/20"
                  style={{ backgroundColor: activeGift.bodyColor }}
                />
                <span
                  className="h-3.5 w-3.5 rounded-full border border-current/20"
                  style={{ backgroundColor: activeGift.accentColor }}
                />
              </div>
            </div>

            {/* Footer Carousel Controls */}
            <div className="mt-7 flex items-center justify-between border-t border-current/10 pt-4">
              <button
                type="button"
                onClick={() => stepGift(-1)}
                aria-label="Regalo anterior"
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-current/15 px-3.5 py-1.5 text-xs font-medium opacity-80 transition-all hover:opacity-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Anterior</span>
              </button>

              <span className="micro-label hidden opacity-45 sm:inline">
                ← / → explorar
              </span>

              <button
                type="button"
                onClick={() => stepGift(1)}
                aria-label="Siguiente regalo"
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-current/15 px-3.5 py-1.5 text-xs font-medium opacity-80 transition-all hover:opacity-100"
              >
                <span>Siguiente</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
