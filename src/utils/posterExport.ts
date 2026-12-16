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
 * Captures the live WebGL <canvas> (with preserveDrawingBuffer: true) and composes
 * a museum-grade 1080x1350 (4:5) Editorial Postcard PNG ready for Instagram Stories / X.
 */
export async function exportEditorialPoster({
  atmosphere,
  edition,
  giftCount,
}: PosterExportOptions): Promise<boolean> {
  const glCanvas = document.querySelector('canvas');
  if (!glCanvas) return false;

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
  if (!ctx) return false;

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

  ctx.font = 'italic 600 54px "Bodoni Moda", "Didot", serif';
  ctx.fillText('saveourdate.es', frameX, 108);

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
  ctx.fillText('INSTALACIÓN ESCULTÓRICA COLABORATIVA · SAVEOURDATE.ES', frameX, frameY + frameH + 98);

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

  // 7. Trigger PNG download
  return new Promise((resolve) => {
    poster.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `solsticio-${atmosphere}-${edition}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      resolve(true);
    }, 'image/png');
  });
}
