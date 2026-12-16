import { useSyncExternalStore } from 'react';

let capturing = false;
const captureListeners = new Set<() => void>();
let registeredCanvas: HTMLCanvasElement | null = null;

export function setSceneCapture(active: boolean): void {
  if (capturing === active) return;
  capturing = active;
  captureListeners.forEach((listener) => listener());
}

export function useSceneCapture(): boolean {
  return useSyncExternalStore(
    (listener) => {
      captureListeners.add(listener);
      return () => captureListeners.delete(listener);
    },
    () => capturing,
    () => false
  );
}

export function registerSceneCanvas(canvas: HTMLCanvasElement): void {
  registeredCanvas = canvas;
  canvas.dataset.solsticioCanvas = 'true';
}

export function getSceneCanvas(): HTMLCanvasElement | null {
  if (registeredCanvas?.isConnected) return registeredCanvas;
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLCanvasElement>('canvas[data-solsticio-canvas]');
}

export function waitForSceneFrames(frames = 3): Promise<void> {
  if (typeof requestAnimationFrame === 'undefined') {
    return new Promise((resolve) => window.setTimeout(resolve, 80));
  }
  return new Promise((resolve) => {
    let remaining = Math.max(1, frames);
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        resolve();
        return;
      }
      window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  });
}
