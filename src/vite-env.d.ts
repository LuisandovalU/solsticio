/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /**
   * Canonical public origin for share links (`/t/<slug>`) and auth redirects,
   * e.g. `https://saveourdate.es`. Optional: production falls back to
   * `https://saveourdate.es` and localhost dev keeps the local origin.
   */
  readonly VITE_PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
