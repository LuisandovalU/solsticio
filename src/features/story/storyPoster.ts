import {
  ATMOSPHERE_META,
  EDITION_META,
  type AtmosphereMode,
  type TreeEdition,
} from '../../types/solsticio';
import {
  getSceneCanvas,
  setSceneCapture,
  waitForSceneFrames,
} from './sceneCapture';

export interface PosterExportOptions {
  atmosphere: AtmosphereMode;
  edition: TreeEdition;
  giftCount: number;
}

export interface StoryPosterOptions extends PosterExportOptions {
  ownerName: string;
  shareUrl: string;
}

const SANS = '"Outfit", -apple-system, BlinkMacSystemFont, sans-serif';
const DISPLAY = '"Bodoni Moda", "Didot", serif';
const PLAQUE = '"Cinzel", "Times New Roman", serif';
const SCRIPT = '"Pinyon Script", "Snell Roundhand", cursive';

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].every((n) => Number.isFinite(n))) return [r, g, b];
  }
  return null;
}

function withAlpha(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function buildFont(style: string | undefined, weight: string, size: number, family: string): string {
  return `${style ? `${style} ` : ''}${weight} ${size}px ${family}`;
}

interface FittedTextOptions {
  style?: string;
  weight: string;
  family: string;
  maxSize: number;
  minSize?: number;
  maxWidth: number;
  align?: CanvasTextAlign;
  x: number;
  y: number;
}

function drawFittedText(ctx: CanvasRenderingContext2D, text: string, options: FittedTextOptions): void {
  const minSize = options.minSize ?? Math.min(options.maxSize, 18);
  let size = options.maxSize;
  const setFont = () => {
    ctx.font = buildFont(options.style, options.weight, size, options.family);
  };
  setFont();
  while (size > minSize && ctx.measureText(text).width > options.maxWidth) {
    size -= 2;
    setFont();
  }

  let display = text;
  if (ctx.measureText(display).width > options.maxWidth) {
    while (display.length > 2 && ctx.measureText(`${display}…`).width > options.maxWidth) {
      display = display.slice(0, -1);
    }
    display = `${display.trimEnd()}…`;
  }

  ctx.textAlign = options.align ?? 'center';
  ctx.fillText(display, options.x, options.y);
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  focusY = 0.5
): void {
  const srcW = source.width;
  const srcH = source.height;
  if (!srcW || !srcH) return;
  const targetAspect = targetW / targetH;
  const sourceAspect = srcW / srcH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (sourceAspect < targetAspect) {
    sw = srcW;
    sh = srcW / targetAspect;
    sy = Math.max(0, (srcH - sh) * focusY);
  } else {
    sh = srcH;
    sw = srcH * targetAspect;
    sx = Math.max(0, (srcW - sw) * 0.5);
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function extractStorySlug(shareUrl: string, fallback: string): string {
  try {
    const url = new URL(shareUrl, 'https://saveourdate.es');
    const match = url.pathname.match(/\/t\/([^/]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]).slice(0, 40);
  } catch {
    // Fall back to atmosphere name below.
  }
  return fallback;
}

async function captureScene<T>(compose: (glCanvas: HTMLCanvasElement) => T): Promise<T | null> {
  const glCanvas = getSceneCanvas();
  if (!glCanvas) return null;

  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    // Font loading must never block an export.
  }

  setSceneCapture(true);
  try {
    await waitForSceneFrames(4);
    return compose(glCanvas);
  } finally {
    setSceneCapture(false);
  }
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

function composeEditorialCanvas(
  glCanvas: HTMLCanvasElement,
  { atmosphere, edition, giftCount }: PosterExportOptions
): HTMLCanvasElement | null {
  const W = 1080;
  const H = 1350;
  const poster = document.createElement('canvas');
  poster.width = W;
  poster.height = H;
  const ctx = poster.getContext('2d');
  if (!ctx) return null;

  const meta = ATMOSPHERE_META[atmosphere];
  const edMeta = EDITION_META[edition];

  ctx.fillStyle = meta.posterPaperHex;
  ctx.fillRect(0, 0, W, H);

  const marginX = 68;
  const topHeaderH = 148;
  const bottomFooterH = 142;
  const frameX = marginX;
  const frameY = topHeaderH;
  const frameW = W - marginX * 2;
  const frameH = H - topHeaderH - bottomFooterH;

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

  ctx.drawImage(glCanvas, sx, sy, sw, sh, frameX, frameY, frameW, frameH);

  ctx.strokeStyle = meta.posterBorderHex;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  ctx.fillStyle = meta.posterInkHex;
  ctx.textBaseline = 'alphabetic';

  ctx.font = `italic 600 58px ${DISPLAY}`;
  ctx.fillText('SaveOurDate', frameX, 108);

  ctx.textAlign = 'right';
  ctx.font = `600 14px ${PLAQUE}`;
  ctx.fillText(
    `N.º ${String(giftCount).padStart(2, '0')} REGALOS`,
    frameX + frameW,
    84
  );

  ctx.globalAlpha = 0.64;
  ctx.font = `500 13px ${SANS}`;
  ctx.fillText(
    `ATMOSFERA ${meta.label.toUpperCase()} · EDICIÓN ${edMeta.label.toUpperCase()}`,
    frameX + frameW,
    108
  );

  ctx.globalAlpha = 0.88;
  ctx.textAlign = 'left';
  ctx.font = `400 36px ${SCRIPT}`;
  ctx.fillText('Donde tu gente ilumina tu invierno', frameX, frameY + frameH + 66);

  ctx.globalAlpha = 0.55;
  ctx.font = `500 13px ${SANS}`;
  ctx.fillText(
    'INSTALACIÓN ESCULTÓRICA COLABORATIVA · SAVEOURDATE 2026',
    frameX,
    frameY + frameH + 98
  );

  ctx.textAlign = 'right';
  const yearStamp = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillText(yearStamp.toUpperCase(), frameX + frameW, frameY + frameH + 98);
  ctx.globalAlpha = 1;

  const random = seededRandom(giftCount * 97 + edition.length * 31 + atmosphere.length * 13);
  ctx.fillStyle = atmosphere === 'marfil' ? 'rgba(0,0,0,0.014)' : 'rgba(255,255,255,0.014)';
  for (let i = 0; i < 4500; i++) {
    const gx = random() * W;
    const gy = random() * H;
    ctx.fillRect(gx, gy, 1.2, 1.2);
  }

  return poster;
}

/**
 * Renders a 1080x1350 (4:5) editorial postcard PNG from the live WebGL canvas.
 */
export async function renderEditorialPosterFile(
  options: PosterExportOptions
): Promise<File | null> {
  const poster = await captureScene((glCanvas) => composeEditorialCanvas(glCanvas, options));
  if (!poster) return null;
  return canvasToFile(poster, `saveourdate-${options.atmosphere}-${options.edition}.png`);
}

function composeStoryCanvas(
  glCanvas: HTMLCanvasElement,
  { atmosphere, edition, giftCount, ownerName, shareUrl }: StoryPosterOptions
): HTMLCanvasElement | null {
  const W = 1080;
  const H = 1920;
  const story = document.createElement('canvas');
  story.width = W;
  story.height = H;
  const ctx = story.getContext('2d');
  if (!ctx) return null;

  const meta = ATMOSPHERE_META[atmosphere];
  const edMeta = EDITION_META[edition];
  const paper = meta.posterPaperHex;
  const ink = meta.posterInkHex;
  const isLightAtmosphere = atmosphere === 'marfil';

  // Full-bleed scene: no frame, no paper margins, no rectangular border.
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);
  drawCover(ctx, glCanvas, W, H, 0.5);

  // Continuous atmospheric scrims blend the live render into the poster for legible typography.
  const topScrim = ctx.createLinearGradient(0, 0, 0, 560);
  topScrim.addColorStop(0, withAlpha(paper, 0.94));
  topScrim.addColorStop(0.52, withAlpha(paper, 0.56));
  topScrim.addColorStop(1, withAlpha(paper, 0));
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, 560);

  const bottomScrim = ctx.createLinearGradient(0, 1260, 0, H);
  bottomScrim.addColorStop(0, withAlpha(paper, 0));
  bottomScrim.addColorStop(0.52, withAlpha(paper, 0.58));
  bottomScrim.addColorStop(1, withAlpha(paper, 0.95));
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, 1260, W, H - 1260);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;

  // 1. Brand masthead
  ctx.save();
  ctx.shadowColor = isLightAtmosphere ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  drawFittedText(ctx, 'SaveOurDate', {
    style: 'italic',
    weight: '600',
    family: DISPLAY,
    maxSize: 84,
    minSize: 56,
    maxWidth: 900,
    x: W / 2,
    y: 238,
  });
  ctx.restore();

  // 2. Tree name
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.94;
  drawFittedText(ctx, `Árbol de ${ownerName}`, {
    weight: '500',
    family: SANS,
    maxSize: 36,
    minSize: 24,
    maxWidth: 860,
    x: W / 2,
    y: 304,
  });
  ctx.globalAlpha = 1;

  // 3. Count + atmosphere badge
  const badgeText = `N.º ${String(giftCount).padStart(2, '0')} REGALOS · ${meta.label.toUpperCase()}`;
  ctx.font = `600 21px ${PLAQUE}`;
  const badgeTextW = ctx.measureText(badgeText).width;
  const badgeW = Math.min(940, badgeTextW + 80);
  const badgeH = 54;
  const badgeX = (W - badgeW) / 2;
  const badgeY = 334;
  roundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = isLightAtmosphere ? withAlpha('#ffffff', 0.58) : withAlpha('#000000', 0.36);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = isLightAtmosphere ? withAlpha(ink, 0.22) : withAlpha(paper, 0.38);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.92;
  ctx.fillText(badgeText, W / 2, badgeY + 35);
  ctx.globalAlpha = 0.6;
  ctx.font = `500 18px ${PLAQUE}`;
  ctx.fillText(`EDICIÓN ${edMeta.label.toUpperCase()}`, W / 2, 428);
  ctx.globalAlpha = 1;

  // 4. Editorial phrase
  ctx.save();
  ctx.shadowColor = isLightAtmosphere ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.97;
  drawFittedText(ctx, 'Donde tu gente ilumina tu invierno', {
    weight: '400',
    family: SCRIPT,
    maxSize: 64,
    minSize: 42,
    maxWidth: 900,
    x: W / 2,
    y: 1588,
  });
  ctx.restore();
  ctx.globalAlpha = 1;

  // 5. URL pill
  const visibleUrl = shareUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  let urlSize = 32;
  ctx.font = `600 ${urlSize}px ${SANS}`;
  while (urlSize > 22 && ctx.measureText(visibleUrl).width > 840) {
    urlSize -= 2;
    ctx.font = `600 ${urlSize}px ${SANS}`;
  }
  const urlText = ctx.measureText(visibleUrl).width > 840
    ? (() => {
        let text = visibleUrl;
        while (text.length > 4 && ctx.measureText(`${text}…`).width > 840) {
          text = text.slice(0, -1);
        }
        return `${text.trimEnd()}…`;
      })()
    : visibleUrl;
  const pillTextW = ctx.measureText(urlText).width;
  const pillH = 76;
  const pillW = Math.min(940, pillTextW + 76);
  const pillX = (W - pillW) / 2;
  const pillY = 1642;
  roundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = isLightAtmosphere ? withAlpha('#ffffff', 0.62) : withAlpha('#05070b', 0.5);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = isLightAtmosphere ? withAlpha(ink, 0.22) : withAlpha(paper, 0.34);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.94;
  ctx.textAlign = 'center';
  ctx.fillText(urlText, W / 2, pillY + 49);
  ctx.globalAlpha = 1;

  return story;
}

/**
 * 1080x1920 full-bleed story frame for WhatsApp Status and Instagram Stories.
 * Typography stays inside the platforms' top/bottom safe areas.
 */
export async function renderStoryPosterFile(
  options: StoryPosterOptions
): Promise<File | null> {
  const story = await captureScene((glCanvas) => composeStoryCanvas(glCanvas, options));
  if (!story) return null;
  const slug = extractStorySlug(options.shareUrl, options.atmosphere);
  return canvasToFile(story, `saveourdate-historia-${slug}.png`);
}

export function downloadPosterFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportEditorialPoster(options: PosterExportOptions): Promise<boolean> {
  const file = await renderEditorialPosterFile(options);
  if (!file) return false;
  downloadPosterFile(file);
  return true;
}
