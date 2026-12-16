import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link2, MessageCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { buildTreeShareUrl } from '../../utils/moderationUtils';
import { renderStoryPosterFile } from '../../utils/posterExport';
import {
  copyShareLink,
  shareStoryFile,
  storyShareHint,
  type StoryDestination,
} from '../../utils/storyShare';
import { InstagramIcon } from './HowItWorksModal';

interface ShareStorySheetProps {
  open: boolean;
  onClose: () => void;
}

export function ShareStorySheet({ open, onClose }: ShareStorySheetProps) {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const gifts = useSolsticioStore((s) => s.gifts);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const authUser = useSolsticioStore((s) => s.authUser);
  const isLight = atmosphere === 'marfil';
  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);
  const shareUrl = buildTreeShareUrl(activeTree.slug);

  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [sharing, setSharing] = useState<StoryDestination | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPreparing(true);
    setStoryFile(null);
    void renderStoryPosterFile({
      atmosphere,
      edition,
      giftCount: gifts.length,
      ownerName: activeTree.ownerName,
      shareUrl,
    }).then((file) => {
      if (cancelled) return;
      setStoryFile(file);
      setPreparing(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, atmosphere, edition, gifts.length, activeTree.ownerName, shareUrl]);

  const shareStory = async (destination: StoryDestination) => {
    if (sharing) return;
    setSharing(destination);
    try {
      await copyShareLink(shareUrl);
      const file =
        storyFile ??
        (await renderStoryPosterFile({
          atmosphere,
          edition,
          giftCount: gifts.length,
          ownerName: activeTree.ownerName,
          shareUrl,
        }));
      if (!file) {
        toast.error('No se pudo preparar la historia');
        return;
      }
      const result = await shareStoryFile(
        file,
        `Deja un regalo en el árbol de ${activeTree.ownerName}: ${shareUrl}`
      );
      if (result === 'cancelled') return;
      toast.success(
        destination === 'whatsapp' ? 'Historia lista para WhatsApp' : 'Historia lista para Instagram',
        { description: storyShareHint(destination) }
      );
    } finally {
      setSharing(null);
    }
  };

  const panel = isLight
    ? 'border-[#191917]/10 bg-[#f7f5ef]/96 text-[#191917]'
    : 'border-white/12 bg-[#10141d]/96 text-[#f4efe4]';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="share-story-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[4px] sm:items-center sm:p-4"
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
            className={`w-full max-w-md rounded-t-3xl border px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:px-6 sm:pb-6 ${panel}`}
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
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={preparing || sharing !== null}
                onClick={() => void shareStory('whatsapp')}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-55"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{sharing === 'whatsapp' ? 'Preparando…' : 'Historia de WhatsApp'}</span>
              </button>
              <button
                type="button"
                disabled={preparing || sharing !== null}
                onClick={() => void shareStory('instagram')}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] px-5 py-3 text-sm font-semibold text-white disabled:opacity-55"
              >
                <InstagramIcon className="h-4 w-4" />
                <span>{sharing === 'instagram' ? 'Preparando…' : 'Historia de Instagram'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void copyShareLink(shareUrl).then(() => {
                    toast.success('Enlace copiado', { description: shareUrl });
                  });
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-current/15 px-5 py-3 text-sm font-medium"
              >
                <Link2 className="h-4 w-4" />
                <span>Copiar enlace</span>
              </button>
            </div>

            <p className="mt-3 truncate text-center text-[11px] opacity-50">
              {preparing ? 'Preparando la foto de la historia…' : shareUrl.replace(/^https?:\/\//, '')}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
