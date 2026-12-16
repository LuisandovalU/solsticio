import * as THREE from 'three';
import type { GiftPattern } from '../types/solsticio';

const cache = new Map<string, THREE.CanvasTexture>();

function shade(hex: string, amount: number): string {
  const n = hex.replace('#', '');
  const to = (i: number) => {
    const v = Math.max(0, Math.min(255, parseInt(n.slice(i, i + 2), 16) + amount));
    return v.toString(16).padStart(2, '0');
  };
  return `#${to(0)}${to(2)}${to(4)}`;
}

export function getGiftFinishTexture(
  pattern: GiftPattern,
  bodyColor: string
): THREE.CanvasTexture {
  const key = `${pattern}:${bodyColor}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'raya') {
    ctx.fillStyle = shade(bodyColor, -36);
    for (let x = 0; x < size; x += 12) {
      ctx.fillRect(x, 0, 3, size);
    }
    ctx.fillStyle = shade(bodyColor, 28);
    for (let x = 6; x < size; x += 12) {
      ctx.fillRect(x, 0, 1.5, size);
    }
  }

  if (pattern === 'motas') {
    const flecks = [shade(bodyColor, 42), shade(bodyColor, -46), '#d8b777', '#f4efe4'];
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = flecks[i % flecks.length];
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(
        (i * 47) % size,
        (i * 83) % size,
        2 + (i % 4),
        1.4 + (i % 3),
        (i % 7) * 0.4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (pattern === 'damasco') {
    ctx.strokeStyle = shade(bodyColor, -48);
    ctx.lineWidth = 1.8;
    for (let y = -16; y < size + 16; y += 22) {
      for (let x = -16; x < size + 16; x += 22) {
        const ox = ((y / 22) % 2) * 11;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + 11);
        ctx.lineTo(x + ox + 8, y);
        ctx.lineTo(x + ox + 16, y + 11);
        ctx.lineTo(x + ox + 8, y + 22);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  if (pattern === 'constelacion') {
    ctx.fillStyle = shade(bodyColor, 36);
    for (let i = 0; i < 48; i++) {
      const x = (i * 61) % size;
      const y = (i * 97) % size;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 2.4 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(216, 183, 119, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(36, 48);
    ctx.lineTo(78, 70);
    ctx.lineTo(64, 118);
    ctx.lineTo(128, 96);
    ctx.lineTo(170, 142);
    ctx.stroke();
    ctx.fillStyle = '#e8d3a6';
    for (const [x, y] of [
      [36, 48],
      [78, 70],
      [64, 118],
      [128, 96],
      [170, 142],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (pattern === 'liso') {
    ctx.fillStyle = shade(bodyColor, 10);
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 400; i++) {
      ctx.fillRect((i * 37) % size, (i * 53) % size, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}
