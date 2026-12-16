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
    preserveDrawingBuffer: false,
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

export function isConstrainedGpu(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
}
