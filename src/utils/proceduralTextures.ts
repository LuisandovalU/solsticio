import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
}

/**
 * Converts a high-frequency grayscale height/bump canvas into an exact tangent-space Sobel RGB Normal Map (1024x1024)
 */
function createSobelNormalMap(heightCanvas: HTMLCanvasElement, strength = 2.35): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const outImg = nCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(outImg, 0, 0);
  const normalTex = new THREE.CanvasTexture(normalCanvas);
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.anisotropy = 8;
  return normalTex;
}

// Deterministic pseudo-random generator for consistent artisanal textures
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedTerrazzo: PBRTextureSet | null = null;
let cachedCeramicLathe: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
let cachedWalnut: PBRTextureSet | null = null;
let cachedCottonPaper: { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;

/**
 * Generates a 1024x1024 procedural Travertine Terrazzo PBR texture set:
 * - Warm travertine mortar base
 * - 1,150+ polygonal mineral aggregate chips (cream marble, winter sage, terracotta, basalt, and gleaming brass flecks)
 */
export function getTerrazzoTextures(): PBRTextureSet {
  if (cachedTerrazzo) return cachedTerrazzo;

  const size = 1024;
  const rand = mulberry32(20261221);

  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  // 1. Warm travertine mortar base
  aCtx.fillStyle = '#ddd7cb';
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#b8b8b8'; // ~0.72 roughness for honed travertine mortar
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle cloudy limestone variation in mortar
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 28 + rand() * 95;
    const grad = aCtx.createRadialGradient(x, y, 2, x, y, rad);
    const warmShift = rand() > 0.5 ? 'rgba(235, 230, 219, 0.14)' : 'rgba(198, 190, 176, 0.12)';
    grad.addColorStop(0, warmShift);
    grad.addColorStop(1, 'rgba(221, 215, 203, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // Fine high-frequency mineral pores for crisp normal-map micro-relief
  for (let i = 0; i < 6400; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 0.6 + rand() * 1.35;
    aCtx.fillStyle = rand() > 0.5 ? 'rgba(165, 157, 144, 0.20)' : 'rgba(248, 245, 238, 0.22)';
    aCtx.fillRect(px, py, pr, pr);
    bCtx.fillStyle = rand() > 0.45 ? 'rgba(92, 92, 92, 0.42)' : 'rgba(156, 156, 156, 0.32)';
    bCtx.fillRect(px, py, pr, pr);
  }

  // 2. +1,150 polygonal mineral chips + brass sparks
  const chipPalette = [
    { albedo: '#f3efe6', rough: '#585858', bump: '#969696', weight: 0.32, scale: [5, 21] }, // Cream Carrara marble
    { albedo: '#c7c0b2', rough: '#707070', bump: '#8c8c8c', weight: 0.24, scale: [4, 17] }, // Honed limestone
    { albedo: '#6e8073', rough: '#626262', bump: '#929292', weight: 0.15, scale: [4, 16] }, // Sage serpentine
    { albedo: '#b46a52', rough: '#686868', bump: '#909090', weight: 0.13, scale: [4, 15] }, // Terracotta sienna
    { albedo: '#35373a', rough: '#505050', bump: '#989898', weight: 0.10, scale: [3, 13] }, // Volcanic basalt
    { albedo: '#d6b26a', rough: '#1c1c1c', bump: '#adadad', weight: 0.06, scale: [2, 6.5] }, // Gleaming brass sparks
  ];

  const pickChipSpec = () => {
    const r = rand();
    let acc = 0;
    for (const item of chipPalette) {
      acc += item.weight;
      if (r <= acc) return item;
    }
    return chipPalette[0];
  };

  const drawPolygon = (
    ctx: CanvasRenderingContext2D,
    pts: Array<[number, number]>,
    offsetX: number,
    offsetY: number,
    fill: string
  ) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + offsetX, pts[0][1] + offsetY);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k][0] + offsetX, pts[k][1] + offsetY);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const totalChips = 1180;
  for (let i = 0; i < totalChips; i++) {
    const spec = pickChipSpec();
    const cx = rand() * size;
    const cy = rand() * size;
    const baseR = spec.scale[0] + Math.pow(rand(), 1.45) * (spec.scale[1] - spec.scale[0]);
    const sides = 5 + Math.floor(rand() * 4);
    const rot = rand() * Math.PI * 2;

    const poly: Array<[number, number]> = [];
    for (let s = 0; s < sides; s++) {
      const angle = rot + (s / sides) * Math.PI * 2 + (rand() - 0.5) * 0.42;
      const rad = baseR * (0.64 + rand() * 0.52);
      poly.push([cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad]);
    }

    // Tile-wrap around edges for seamless UV tiling
    const offsets: Array<[number, number]> = [[0, 0]];
    if (cx < baseR * 2) offsets.push([size, 0]);
    if (cx > size - baseR * 2) offsets.push([-size, 0]);
    if (cy < baseR * 2) offsets.push([0, size]);
    if (cy > size - baseR * 2) offsets.push([0, -size]);

    for (const [ox, oy] of offsets) {
      drawPolygon(aCtx, poly, ox, oy, spec.albedo);
      drawPolygon(rCtx, poly, ox, oy, spec.rough);
      drawPolygon(bCtx, poly, ox, oy, spec.bump);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  const normalMap = createSobelNormalMap(bumpCanvas, 2.45);

  cachedTerrazzo = { map, roughnessMap, bumpMap, normalMap };
  return cachedTerrazzo;
}

/**
 * Potter's wheel horizontal micro-grooves texture for sculptural stoneware ceramic (Gres)
 */
export function getCeramicLatheTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  if (cachedCeramicLathe) return cachedCeramicLathe;

  const width = 256;
  const height = 1024;
  const rand = mulberry32(88412);

  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  bumpCanvas.width = roughCanvas.width = width;
  bumpCanvas.height = roughCanvas.height = height;

  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, width, height);

  // Concentric potter's wheel throwing rings along V
  for (let y = 0; y < height; y++) {
    const wave =
      Math.sin(y * 0.34) * 14 +
      Math.sin(y * 0.89 + 1.3) * 8 +
      (rand() - 0.5) * 10;
    const bVal = Math.max(0, Math.min(255, Math.round(128 + wave)));
    const rVal = Math.max(40, Math.min(160, Math.round(92 - wave * 0.45)));

    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, width, 1);

    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, width, 1);
  }

  // Delicate stoneware mineral speckles
  for (let i = 0; i < 1400; i++) {
    const x = rand() * width;
    const y = rand() * height;
    rCtx.fillStyle = 'rgba(135, 135, 135, 0.35)';
    rCtx.fillRect(x, y, 1.5, 1.5);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  cachedCeramicLathe = { bumpMap, roughnessMap };
  return cachedCeramicLathe;
}

/**
 * Smoked Dark Walnut procedural wood grain for the turned sculptural trunk
 */
export function getSmokedWalnutTextures(): PBRTextureSet {
  if (cachedWalnut) return cachedWalnut;

  const w = 512;
  const h = 512;
  const rand = mulberry32(44091);

  const aCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  aCanvas.width = rCanvas.width = bCanvas.width = w;
  aCanvas.height = rCanvas.height = bCanvas.height = h;

  const aCtx = aCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;

  aCtx.fillStyle = '#2b1e17';
  aCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#787878';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Flowing vertical wood fibers
  for (let x = 0; x < w; x++) {
    const grain =
      Math.sin(x * 0.12 + Math.sin(x * 0.03) * 2.5) * 0.5 +
      Math.sin(x * 0.43) * 0.3 +
      (rand() - 0.5) * 0.2;
    const r = Math.round(43 + grain * 16);
    const g = Math.round(30 + grain * 11);
    const b = Math.round(23 + grain * 8);
    aCtx.fillStyle = `rgb(${r},${g},${b})`;
    aCtx.fillRect(x, 0, 1, h);

    const bVal = Math.round(128 + grain * 24);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, 0, 1, h);

    const roughVal = Math.round(115 - grain * 20);
    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.fillRect(x, 0, 1, h);
  }

  // Open walnut pores
  for (let i = 0; i < 1800; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const len = 6 + rand() * 22;
    aCtx.fillStyle = 'rgba(20, 13, 9, 0.38)';
    aCtx.fillRect(px, py, 1.2, len);
    bCtx.fillStyle = 'rgba(85, 85, 85, 0.45)';
    bCtx.fillRect(px, py, 1.2, len);
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  cachedWalnut = { map, roughnessMap, bumpMap };
  return cachedWalnut;
}

/**
 * Fine tactile 300gsm cotton rag paper texture for Atelier & Maison luxury gift boxes
 */
export function getCottonPaperTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  if (cachedCottonPaper) return cachedCottonPaper;

  const size = 512;
  const rand = mulberry32(77321);

  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  bCanvas.width = rCanvas.width = size;
  bCanvas.height = rCanvas.height = size;

  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#cfcfcf'; // Matte tactile cotton paper (~0.81 roughness)
  rCtx.fillRect(0, 0, size, size);

  // Interlaced organic cotton rag micro-fibers
  for (let i = 0; i < 5500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const angle = rand() * Math.PI * 2;
    const len = 3 + rand() * 9;
    const shade = rand() > 0.5 ? 148 : 108;

    bCtx.strokeStyle = `rgba(${shade},${shade},${shade},0.35)`;
    bCtx.lineWidth = 0.9;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    bCtx.stroke();

    const rShade = rand() > 0.5 ? 218 : 192;
    rCtx.strokeStyle = `rgba(${rShade},${rShade},${rShade},0.3)`;
    rCtx.lineWidth = 1;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    rCtx.stroke();
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);

  cachedCottonPaper = { bumpMap, roughnessMap };
  return cachedCottonPaper;
}
