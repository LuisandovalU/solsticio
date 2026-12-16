import * as THREE from 'three';

type RendererDefaults = ConstructorParameters<typeof THREE.WebGLRenderer>[0];

type RenderCanvas = HTMLCanvasElement | OffscreenCanvas;

function readContext(
  canvas: RenderCanvas,
  attributes: WebGLContextAttributes
): WebGL2RenderingContext | null {
  const context = canvas.getContext('webgl2', attributes);
  return context && 'canvas' in context ? (context as WebGL2RenderingContext) : null;
}

/**
 * iOS Safari can reject the default high-performance WebGL2 attributes and, if that
 * throw escapes React Three Fiber, the whole page unmounts to a blank screen.
 * Try the requested context first, then a lighter one Safari is more willing to give.
 */
export function createSafeWebGLRenderer(defaults: RendererDefaults = {}): THREE.WebGLRenderer {
  const options = defaults ?? {};
  const canvas = options.canvas as RenderCanvas | undefined;
  if (!canvas) {
    return new THREE.WebGLRenderer(options);
  }

  const preferred: WebGLContextAttributes = {
    alpha: options.alpha ?? true,
    depth: true,
    stencil: false,
    antialias: options.antialias ?? false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
    powerPreference: options.powerPreference ?? 'default',
    failIfMajorPerformanceCaveat: false,
  };

  const lighter: WebGLContextAttributes = {
    alpha: true,
    depth: true,
    stencil: false,
    antialias: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: false,
  };

  const context =
    readContext(canvas, preferred) ??
    readContext(canvas, lighter) ??
    readContext(canvas, { failIfMajorPerformanceCaveat: false });

  if (!context) {
    throw new Error('Error creating WebGL context.');
  }

  return new THREE.WebGLRenderer({
    ...options,
    canvas,
    context,
  });
}

/**
 * True when running inside a Meta integrated browser (Instagram / Facebook
 * WebView): `Instagram` in IG's UA, `FBAN`/`FBAV` in FB's, or a generic
 * WebView token (`WebView` / Android `wv`). These shells throttle the main
 * thread, overlay their own chrome over the bottom of the viewport and often
 * software-rasterize WebGL, so the scene must boot on the lightest path.
 */
export function isMetaWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /(Instagram|FBAN|FBAV|WebView|;\s*wv\))/.test(navigator.userAgent || '');
}

/**
 * True for phones/tablets and low-end hardware where full DPR, shadow maps,
 * N8AO and high particle counts would jeopardize frame rate. Evaluated once
 * at startup by callers (mount-time), so a later resize/rotate never churns
 * the renderer configuration mid-session.
 */
export function isConstrainedGpu(): boolean {
  if (typeof window === 'undefined') return false;
  // Meta WebViews always take the constrained path (dpr cap, no shadow maps,
  // no N8AO) regardless of the host device's reported capabilities.
  if (isMetaWebView()) return true;
  if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768) return true;
  // Low-end laptops/desktops: few logical cores or little device memory.
  if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) {
    return true;
  }
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof deviceMemory === 'number' && deviceMemory <= 4) return true;
  // Respect Save-Data: prefer the lighter GPU path on metered connections.
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return connection?.saveData === true;
}
