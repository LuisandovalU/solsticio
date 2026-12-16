import { downloadPosterFile } from './posterExport';

export type StoryDestination = 'whatsapp' | 'instagram';

type ShareNavigator = Navigator & {
  canShare?: (data?: ShareData) => boolean;
};

export async function copyShareLink(url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // The story can still be shared if the clipboard is blocked.
  }
}

export async function shareStoryFile(
  file: File,
  text: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const nav = navigator as ShareNavigator;
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: 'SaveOurDate',
        text,
      });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  downloadPosterFile(file);
  return 'downloaded';
}

export function storyShareHint(destination: StoryDestination): string {
  if (destination === 'whatsapp') {
    return 'Elige WhatsApp y publícala en tu Estado. El enlace ya está copiado.';
  }
  return 'Elige Instagram y súbela a tu historia. El enlace ya está copiado para el sticker.';
}
