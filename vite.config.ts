import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

/**
 * Pre-compresses built JS/CSS/HTML assets as `.br` (Brotli) and `.gz` (Gzip)
 * sidecars next to the originals. vite-plugin-compression2 is not installed;
 * this uses only Node built-ins, so package.json/lock stay untouched and the
 * build output remains a plain static `dist/` for AWS Amplify. Assets under
 * 8 KiB are skipped (sidecar overhead would outweigh the saving).
 */
function precompressPlugin(): Plugin {
  const COMPRESSIBLE = new Set(['.js', '.css', '.html']);
  const MIN_BYTES = 8 * 1024;

  async function collect(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) files.push(...(await collect(full)));
      else files.push(full);
    }
    return files;
  }

  return {
    name: 'precompress-assets',
    apply: 'build',
    async closeBundle() {
      const outDir = join(process.cwd(), 'dist');
      for (const file of await collect(outDir)) {
        const ext = file.slice(file.lastIndexOf('.'));
        if (!COMPRESSIBLE.has(ext)) continue;
        const data = await readFile(file);
        if (data.byteLength < MIN_BYTES) continue;
        const [br, gz] = await Promise.all([
          brotliAsync(data, {
            params: { [constants.BROTLI_PARAM_QUALITY]: 6 },
          }),
          gzipAsync(data, { level: 9 }),
        ]);
        await Promise.all([
          writeFile(`${file}.br`, br),
          writeFile(`${file}.gz`, gz),
        ]);
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react({
      babel: {
        babelrc: false,
        configFile: false,
      },
    }),
    tailwindcss(),
    precompressPlugin(),
  ],
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-compat'],
  },
  build: {
    // es2020/safari15 baseline stays Amplify- and mobile-WebView-safe; esbuild
    // minification is Vite's default and needs no extra dependency.
    target: ['es2020', 'safari15'],
    minify: 'esbuild',
    sourcemap: false,
    // vendor-physics (Rapier WASM, lazy-loaded after first paint) is the only
    // chunk allowed past the default 500 kB warning threshold.
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // Stable vendor chunks: three/postprocessing (cached across app
        // deploys), plus tone/rapier which are only fetched on demand
        // (dynamic import in soundEngine / lazy PhysicsLayer).
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@dimforge') || id.includes('@react-three/rapier')) {
            return 'vendor-physics';
          }
          if (id.includes('/tone/')) return 'vendor-tone';
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/scheduler/')
          ) {
            // React rarely changes between deploys: split it out so app-code
            // chunks stay cacheable on AWS Amplify (immutable /assets/**).
            return 'vendor-react';
          }
          // Post-processing is lazy-loaded with PostProcessingRig: keep it out
          // of the initial vendor-three chunk so its parse + shader compiles
          // stay off the critical first-frame path (LCP/TBT on mobile).
          if (id.includes('@react-three/postprocessing') || id.includes('/postprocessing/')) {
            return 'vendor-postprocessing';
          }
          if (
            id.includes('@react-three') ||
            id.includes('three-mesh-bvh') ||
            id.includes('/three/')
          ) {
            return 'vendor-three';
          }
          return undefined;
        },
      },
    },
  },
});
