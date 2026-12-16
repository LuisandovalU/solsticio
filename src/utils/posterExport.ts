import {
  ATMOSPHERE_META,
  EDITION_META,
  type AtmosphereMode,
  type TreeEdition,
} from '../types/solsticio';

export interface PosterExportOptions {
  atmosphere: AtmosphereMode;
  edition: TreeEdition;
  giftCount: number;
}

/**
 * Renders a museum-grade 1080x1350 (4:5) Editorial Postcard PNG Blob from the live WebGL <canvas>.
 */
export async function renderEditorialPosterFile({
  atmosphere,
  edition,
  giftCount,
}: PosterExportOptions): Promise<File | null> {
  const glCanvas = document.querySelector('canvas');
  if (!glCanvas) return null;

  // Ensure editorial fonts are ready before painting canvas typography
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1350;
  const poster = document.createElement('canvas');
  poster.width = W;
  poster.height = H;
  const ctx = poster.getContext('2d');
  if (!ctx) return null;

  const meta = ATMOSPHERE_META[atmosphere];
  const edMeta = EDITION_META[edition];

  // 1. Gallery paper background adapted to active atmosphere
  ctx.fillStyle = meta.posterPaperHex;
  ctx.fillRect(0, 0, W, H);

  // 2. Crisp 4:5 centered crop of the WebGL render inside editorial mat margins
  const marginX = 68;
  const topHeaderH = 148;
  const bottomFooterH = 142;
  const frameX = marginX;
  const frameY = topHeaderH;
  const frameW = W - marginX * 2; // 944
  const frameH = H - topHeaderH - bottomFooterH; // 1060

  const srcW = glCanvas.width;
  const srcH = glCanvas.height;
  const targetAspect = frameW / frameH;
  const srcAspect = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > targetAspect) {
    sw = srcH * targetAspect;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / targetAspect;
    sy = (srcH - sh) * 0.5;
  }

  ctx.save();
  ctx.drawImage(glCanvas, sx, sy, sw, sh, frameX, frameY, frameW, frameH);
  ctx.restore();

  // 3. Hairline architectural border around WebGL frame & outer print border
  ctx.strokeStyle = meta.posterBorderHex;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // 4. Editorial Masthead Header
  ctx.fillStyle = meta.posterInkHex;
  ctx.textBaseline = 'alphabetic';

  ctx.font = 'italic 600 58px "Bodoni Moda", "Didot", serif';
  ctx.fillText('SaveOurDate', frameX, 108);

  ctx.textAlign = 'right';
  ctx.font = '600 14px "Cinzel", "Times New Roman", serif';
  const countStr = `N.º ${String(giftCount).padStart(2, '0')} REGALOS`;
  ctx.fillText(countStr, frameX + frameW, 84);

  ctx.globalAlpha = 0.64;
  ctx.font = '500 13px "Outfit", -apple-system, sans-serif';
  ctx.fillText(
    `ATMOSFERA ${meta.label.toUpperCase()} · EDICIÓN ${edMeta.label.toUpperCase()}`,
    frameX + frameW,
    108
  );

  // 5. Editorial Footer Colophon
  ctx.globalAlpha = 0.88;
  ctx.textAlign = 'left';
  ctx.font = '400 36px "Pinyon Script", cursive';
  ctx.fillText('Donde tu gente ilumina tu invierno', frameX, frameY + frameH + 66);

  ctx.globalAlpha = 0.55;
  ctx.font = '500 13px "Outfit", -apple-system, sans-serif';
  ctx.fillText('INSTALACIÓN ESCULTÓRICA COLABORATIVA · SAVEOURDATE 2026', frameX, frameY + frameH + 98);

  ctx.textAlign = 'right';
  const yearStamp = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillText(yearStamp.toUpperCase(), frameX + frameW, frameY + frameH + 98);
  ctx.globalAlpha = 1;

  // 6. Subtle tactile paper grain overlay on poster margins
  ctx.fillStyle = atmosphere === 'marfil' ? 'rgba(0,0,0,0.014)' : 'rgba(255,255,255,0.014)';
  for (let i = 0; i < 4500; i++) {
    const gx = Math.random() * W;
    const gy = Math.random() * H;
    ctx.fillRect(gx, gy, 1.2, 1.2);
  }

  // 7. Return File for native Web Share (Instagram / WhatsApp) or download
  return new Promise((resolve) => {
    poster.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(
        new File([blob], `saveourdate-${atmosphere}-${edition}.png`, {
          type: 'image/png',
        })
      );
    }, 'image/png');
  });
}

export interface StoryPosterOptions extends PosterExportOptions {
  ownerName: string;
  shareUrl: string;
}

function canvasToFile(canvas: HTMLCanvasElement, filename: string): Promise<File | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

/**
 * 1080x1920 story frame for WhatsApp Status and Instagram Stories.
 * Text stays inside the safe area those apps cover with their own controls.
 */
export async function renderStoryPosterFile({
  atmosphere,
  edition,
  giftCount,
  ownerName,
  shareUrl,
}: StoryPosterOptions): Promise<File | null> {
  const glCanvas = document.querySelector('canvas');
  if (!glCanvas) return null;

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1920;
  const story = document.createElement('canvas');
  story.width = W;
  story.height = H;
  const ctx = story.getContext('2d');
  if (!ctx) return null;

  const meta = ATMOSPHERE_META[atmosphere];
  const edMeta = EDITION_META[edition];

  ctx.fillStyle = meta.posterPaperHex;
  ctx.fillRect(0, 0, W, H);

  const frameX = 72;
  const frameY = 430;
  const frameW = W - frameX * 2;
  const frameH = 1040;
  const scale = Math.min(frameW / glCanvas.width, frameH / glCanvas.height);
  const drawW = glCanvas.width * scale;
  const drawH = glCanvas.height * scale;
  ctx.drawImage(
    glCanvas,
    frameX + (frameW - drawW) / 2,
    frameY + (frameH - drawH) / 2,
    drawW,
    drawH
  );

  ctx.strokeStyle = meta.posterBorderHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  ctx.fillStyle = meta.posterInkHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.font = 'italic 600 72px "Bodoni Moda", "Didot", serif';
  ctx.fillText('SaveOurDate', W / 2, 250);

  ctx.globalAlpha = 0.72;
  ctx.font = '500 28px "Outfit", -apple-system, sans-serif';
  ctx.fillText(`Árbol de ${ownerName}`.slice(0, 42), W / 2, 318);

  ctx.globalAlpha = 0.5;
  ctx.font = '600 18px "Cinzel", "Times New Roman", serif';
  ctx.fillText(
    `N.º ${String(giftCount).padStart(2, '0')} REGALOS  ·  ${edMeta.label.toUpperCase()}`,
    W / 2,
    368
  );

  ctx.globalAlpha = 0.92;
  ctx.font = '400 46px "Pinyon Script", cursive';
  ctx.fillText('Donde tu gente ilumina tu invierno', W / 2, 1568);

  ctx.globalAlpha = 0.78;
  ctx.font = '500 28px "Outfit", -apple-system, sans-serif';
  const visibleUrl = shareUrl.replace(/^https?:\/\//, '');
  ctx.fillText(visibleUrl.slice(0, 46), W / 2, 1636);
  ctx.globalAlpha = 1;

  return canvasToFile(story, `saveourdate-historia-${atmosphere}.png`);
}

export function downloadPosterFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportEditorialPoster(
  options: PosterExportOptions
): Promise<boolean> {
  const file = await renderEditorialPosterFile(options);
  if (!file) return false;

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}
