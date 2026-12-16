import { AnimatePresence, motion } from 'framer-motion';
import { Check, Download, Link2, Loader2, MessageCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStoryShare } from '../../hooks/useStoryShare';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { InstagramIcon } from './HowItWorksModal';

interface ShareStorySheetProps {
  open: boolean;
  onClose: () => void;
}

export function ShareStorySheet({ open, onClose }: ShareStorySheetProps) {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const isLight = atmosphere === 'marfil';
  const {
    previewUrl,
    preparing,
    sharing,
    shareTo,
    download,
    copyLink,
    copied,
    shareUrl,
    displayUrl,
    isOwner,
  } = useStoryShare({ autoPrepare: open });

  const panel = isLight
    ? 'border-[#191917]/10 bg-[#f7f5ef]/96 text-[#191917]'
    : 'border-white/12 bg-[#10141d]/96 text-[#f4efe4]';

  const handleCopy = async () => {
    const ok = await copyLink();
    if (ok) {
      toast.success('¡Enlace copiado!', { description: shareUrl });
    } else {
      toast.error('No se pudo copiar el enlace', { description: shareUrl });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="share-story-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex h-[100dvh] items-end justify-center bg-black/45 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[4px] sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-story-title"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            onClick={(event) => event.stopPropagation()}
            className={`editorial-scroll max-h-[calc(100dvh-env(safe-area-inset-bottom)-1.5rem)] min-h-0 w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:px-6 sm:pb-6 ${panel}`}
          >
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-current/15 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="share-story-title" className="font-serif-editorial text-3xl leading-none">
                  {isOwner ? 'Comparte tu árbol' : 'Comparte este árbol'}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed opacity-65">
                  {isOwner
                    ? 'Una historia vertical con tu árbol y el enlace para dejar un regalo.'
                    : 'Una historia vertical con el árbol y el enlace para dejar un regalo.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar ventana"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-start gap-4">
              {/* 9:16 preview thumbnail — full-bleed, no grey frame/mat. */}
              <div className="relative aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-2xl sm:w-28">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Vista previa de la historia vertical 9:16 de este árbol"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    role="status"
                    aria-label="Preparando la vista previa de la historia"
                    className="flex h-full w-full animate-pulse items-center justify-center"
                  >
                    <Loader2 className="h-5 w-5 animate-spin opacity-60" />
                  </div>
                )}
                <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-white backdrop-blur-sm">
                  9:16
                </span>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <button
                  type="button"
                  disabled={preparing || sharing !== null}
                  onClick={() => void shareTo('whatsapp')}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-55"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>{sharing === 'whatsapp' ? 'Preparando…' : 'Historia de WhatsApp'}</span>
                </button>
                <button
                  type="button"
                  disabled={preparing || sharing !== null}
                  onClick={() => void shareTo('instagram')}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] px-4 py-3 text-sm font-semibold text-white disabled:opacity-55"
                >
                  <InstagramIcon className="h-4 w-4 shrink-0" />
                  <span>{sharing === 'instagram' ? 'Preparando…' : 'Historia de Instagram'}</span>
                </button>
                <button
                  type="button"
                  disabled={preparing || sharing !== null}
                  onClick={() => void download()}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-current/15 px-4 py-3 text-sm font-medium disabled:opacity-55"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Descargar 9:16</span>
                </button>
              </div>
            </div>

            {/* Clickable + copyable public URL */}
            <div
              className={`mt-4 flex min-h-11 items-center gap-1 rounded-full border py-1 pr-1 pl-4 ${
                isLight ? 'border-[#191917]/12 bg-black/[0.03]' : 'border-white/12 bg-white/[0.04]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={shareUrl}
                className="min-w-0 flex-1 truncate text-left text-xs font-medium underline decoration-current/30 underline-offset-2"
              >
                {preparing && !previewUrl ? 'Preparando la foto de la historia…' : displayUrl}
              </a>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-live="polite"
                className={`flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold ${
                  isLight
                    ? 'bg-[#191917] text-[#f8f6f0]'
                    : 'bg-[#e8d3a6] text-[#141519]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>¡Enlace copiado!</span>
                  </>
                ) : (
                  <span>Copiar enlace</span>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
