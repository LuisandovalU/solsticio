import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getPublicSiteOrigin } from '../features/auth/authRedirect';
import {
  downloadPosterFile,
  renderStoryPosterFile,
} from '../features/story/storyPoster';
import { useSolsticioStore } from '../store/useSolsticioStore';
import { copyText } from '../utils/clipboard';

export type StoryDestination = 'whatsapp' | 'instagram';
export type StoryShareResult = 'shared' | 'downloaded' | 'cancelled' | 'error';

type ShareNavigator = Navigator & {
  canShare?: (data?: ShareData) => boolean;
};

/**
 * Canonical public URL for a tree: `https://saveourdate.es/t/<slug>` in
 * production (or `VITE_PUBLIC_SITE_URL` when configured), localhost in dev.
 */
export function buildPublicTreeUrl(slug: string): string {
  const cleanSlug = encodeURIComponent(slug.trim().replace(/^\/+|\/+$/g, ''));
  return `${getPublicSiteOrigin()}/t/${cleanSlug}`;
}

export function storyShareHint(destination: StoryDestination): string {
  if (destination === 'whatsapp') {
    return 'Elige WhatsApp y publícala en tu Estado. El enlace ya está copiado.';
  }
  return 'Elige Instagram y súbela a tu historia. El enlace ya está copiado para el sticker.';
}

export interface UseStoryShareOptions {
  /** Generate the 9:16 poster automatically when true (e.g. while the sheet is open). */
  autoPrepare?: boolean;
  slugOverride?: string;
  ownerNameOverride?: string;
}

/**
 * Encapsulates the full 9:16 story flow for the active tree:
 * generation (`renderStoryPosterFile`), preview (`objectURL`), download
 * and Web Share (`navigator.share` with file fallback to download).
 */
export function useStoryShare(options: UseStoryShareOptions = {}) {
  const { autoPrepare = false, slugOverride, ownerNameOverride } = options;
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const giftCount = useSolsticioStore((s) => s.gifts.length);
  const slug = useSolsticioStore((s) => s.activeTree.slug);
  const ownerName = useSolsticioStore((s) => s.activeTree.ownerName);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTreeOwnerId = useSolsticioStore((s) => s.activeTree.ownerId);

  const effectiveSlug = slugOverride ?? slug;
  const effectiveOwnerName = ownerNameOverride ?? ownerName;
  const shareUrl = useMemo(() => buildPublicTreeUrl(effectiveSlug), [effectiveSlug]);
  const displayUrl = useMemo(() => shareUrl.replace(/^https?:\/\//, ''), [shareUrl]);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [sharing, setSharing] = useState<StoryDestination | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUrlRef = useRef<string | null>(null);
  const fileRef = useRef<File | null>(null);
  const preparingRef = useRef<Promise<File | null> | null>(null);
  const copiedTimerRef = useRef<number | undefined>(undefined);
  const generationKeyRef = useRef('');

  const isOwner = Boolean(authUser && authUser.id === activeTreeOwnerId);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => revokePreview, [revokePreview]);

  const generate = useCallback((): Promise<File | null> => {
    const key = `${atmosphere}|${edition}|${giftCount}|${effectiveOwnerName}|${shareUrl}`;
    if (preparingRef.current && generationKeyRef.current === key) {
      return preparingRef.current;
    }
    generationKeyRef.current = key;
    setPreparing(true);
    setError(null);
    const promise = (async () => {
      try {
        const nextFile = await renderStoryPosterFile({
          atmosphere,
          edition,
          giftCount,
          ownerName: effectiveOwnerName,
          shareUrl,
        });
        if (generationKeyRef.current !== key) return nextFile;
        revokePreview();
        fileRef.current = nextFile;
        setFile(nextFile);
        if (nextFile) {
          const objectUrl = URL.createObjectURL(nextFile);
          previewUrlRef.current = objectUrl;
          setPreviewUrl(objectUrl);
        } else {
          setPreviewUrl(null);
          setError('No se pudo preparar la historia');
        }
        return nextFile;
      } catch {
        if (generationKeyRef.current === key) {
          setError('No se pudo preparar la historia');
        }
        return null;
      } finally {
        if (generationKeyRef.current === key) {
          setPreparing(false);
          preparingRef.current = null;
        }
      }
    })();
    preparingRef.current = promise;
    return promise;
  }, [atmosphere, edition, giftCount, effectiveOwnerName, shareUrl, revokePreview]);

  // Regenerate automatically when enabled (modal open) or when the scene changes.
  useEffect(() => {
    if (!autoPrepare) return;
    revokePreview();
    fileRef.current = null;
    setFile(null);
    setPreviewUrl(null);
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrepare, atmosphere, edition, giftCount, effectiveOwnerName, shareUrl]);

  const ensureFile = useCallback(async (): Promise<File | null> => {
    if (fileRef.current) return fileRef.current;
    return generate();
  }, [generate]);

  const copyLink = useCallback(async (): Promise<boolean> => {
    const ok = await copyText(shareUrl);
    if (ok) {
      setCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
    }
    return ok;
  }, [shareUrl]);

  useEffect(() => () => window.clearTimeout(copiedTimerRef.current), []);

  const download = useCallback(async (): Promise<boolean> => {
    const nextFile = await ensureFile();
    if (!nextFile) {
      toast.error('No se pudo preparar la historia');
      return false;
    }
    downloadPosterFile(nextFile);
    return true;
  }, [ensureFile]);

  const shareTo = useCallback(
    async (destination: StoryDestination): Promise<StoryShareResult> => {
      if (sharing) return 'error';
      setSharing(destination);
      try {
        await copyLink();
        const nextFile = await ensureFile();
        if (!nextFile) {
          toast.error('No se pudo preparar la historia');
          return 'error';
        }
        const text = `Deja un regalo en el árbol de ${effectiveOwnerName}: ${shareUrl}`;
        const nav = navigator as ShareNavigator;
        if (nav.share && nav.canShare?.({ files: [nextFile] })) {
          try {
            await nav.share({ files: [nextFile], title: 'SaveOurDate', text });
            toast.success(
              destination === 'whatsapp'
                ? 'Historia lista para WhatsApp'
                : 'Historia lista para Instagram',
              { description: storyShareHint(destination) },
            );
            return 'shared';
          } catch (shareError) {
            if (shareError instanceof DOMException && shareError.name === 'AbortError') {
              return 'cancelled';
            }
            // Fall through to download on devices that reject file shares.
          }
        } else if (nav.share) {
          try {
            await nav.share({ title: 'SaveOurDate', text, url: shareUrl });
            return 'shared';
          } catch (shareError) {
            if (shareError instanceof DOMException && shareError.name === 'AbortError') {
              return 'cancelled';
            }
          }
        }
        downloadPosterFile(nextFile);
        toast.success('Historia descargada', {
          description: storyShareHint(destination),
        });
        return 'downloaded';
      } finally {
        setSharing(null);
      }
    },
    [sharing, copyLink, ensureFile, effectiveOwnerName, shareUrl],
  );

  const reset = useCallback(() => {
    revokePreview();
    fileRef.current = null;
    generationKeyRef.current = '';
    setFile(null);
    setPreviewUrl(null);
    setError(null);
  }, [revokePreview]);

  return {
    // Context
    atmosphere,
    edition,
    giftCount,
    slug: effectiveSlug,
    ownerName: effectiveOwnerName,
    isOwner,
    shareUrl,
    displayUrl,
    // Poster
    file,
    previewUrl,
    preparing,
    error,
    generate,
    ensureFile,
    reset,
    // Actions
    copied,
    copyLink,
    download,
    sharing,
    shareTo,
  };
}
