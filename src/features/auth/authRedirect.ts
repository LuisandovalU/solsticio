export type AuthIntent = 'browse' | 'create' | 'gift';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export const CANONICAL_SITE_ORIGIN = 'https://saveourdate.es';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const IN_APP_BROWSER_RE =
  /Instagram|FBAN|FBAV|FB_IAB|FBB4A|Messenger|WhatsApp|Line\/|MicroMessenger|TikTok|Snapchat|Twitter/i;

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

function configuredSiteOrigin(): string | null {
  const raw = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin;
  } catch {
    return null;
  }
  return null;
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return IN_APP_BROWSER_RE.test(navigator.userAgent);
}

export function getInAppBrowserName(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (/Instagram|FBAN|FBAV|FB_IAB|FBB4A/i.test(ua)) return 'Instagram';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  if (/Messenger/i.test(ua)) return 'Messenger';
  if (/TikTok/i.test(ua)) return 'TikTok';
  if (/MicroMessenger/i.test(ua)) return 'WeChat';
  if (IN_APP_BROWSER_RE.test(ua)) return 'un navegador integrado';
  return null;
}

export function getPublicSiteOrigin(): string {
  if (typeof window === 'undefined') return CANONICAL_SITE_ORIGIN;
  if (isLocalHostname(window.location.hostname)) return window.location.origin;
  const configured = configuredSiteOrigin();
  if (configured) return configured;
  if (window.location.hostname === 'saveourdate.es') return window.location.origin;
  if (window.location.hostname.endsWith('.saveourdate.es')) return window.location.origin;
  return CANONICAL_SITE_ORIGIN;
}

/**
 * Returns an absolute, allowlisted redirect URL that always lands on saveourdate.es
 * in production (or localhost during local development) and preserves the tree path.
 */
export function resolveAuthRedirectUrl(intent: AuthIntent = 'browse'): string {
  if (typeof window === 'undefined') return `${CANONICAL_SITE_ORIGIN}/`;
  const origin = getPublicSiteOrigin();
  const local = isLocalHostname(window.location.hostname);
  const pathname = window.location.pathname || '/';
  const current = new URLSearchParams(window.location.search);
  const next = new URLSearchParams();

  if (local) {
    const vip = current.get('vip');
    if (vip) next.set('vip', vip);
  }
  if (intent === 'create') next.set('crear', '1');
  if (intent === 'gift') next.set('regalo', '1');

  const query = next.toString();
  return `${origin}${pathname}${query ? `?${query}` : ''}`;
}

export interface AuthUrlError {
  code: string;
  description: string;
}

export function extractAuthErrorFromUrl(): AuthUrlError | null {
  if (typeof window === 'undefined') return null;
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const searchParams = new URLSearchParams(window.location.search);
  const code =
    hashParams.get('error_code') ??
    hashParams.get('error') ??
    searchParams.get('error_code') ??
    searchParams.get('error');
  if (!code) return null;
  const description =
    hashParams.get('error_description') ??
    searchParams.get('error_description') ??
    hashParams.get('error') ??
    searchParams.get('error') ??
    '';
  return { code, description: description.replace(/\+/g, ' ') };
}

const AUTH_URL_KEYS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
  'type',
  'error',
  'error_code',
  'error_description',
  'code',
];

export function cleanAuthUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  const hashIsAuth = AUTH_URL_KEYS.some((key) => hashParams.has(key));
  let searchChanged = false;

  for (const key of ['error', 'error_code', 'error_description', 'code']) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      searchChanged = true;
    }
  }

  if (!hashIsAuth && !searchChanged) return;
  const nextSearch = url.searchParams.toString();
  const nextHash = hashIsAuth ? '' : url.hash;
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`
  );
}

export function readPendingAuthIntent(): AuthIntent | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('crear') === '1') return 'create';
  if (params.get('regalo') === '1') return 'gift';
  return null;
}

export function clearPendingAuthIntent(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of ['crear', 'regalo']) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (!changed) return;
  const search = url.searchParams.toString();
  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${search ? `?${search}` : ''}${url.hash}`
  );
}

export function formatAuthErrorMessage(codeOrName: string, rawMessage = ''): string {
  const text = `${codeOrName} ${rawMessage}`.toLowerCase();
  if (
    text.includes('disallowed_useragent') ||
    text.includes('access_denied') ||
    text.includes('popup')
  ) {
    return 'Google bloqueó el acceso en este navegador. Abre saveourdate.es en Safari o Chrome, o entra con tu correo.';
  }
  if (text.includes('rate') || text.includes('too many') || text.includes('limit')) {
    return 'Demasiados intentos seguidos. Espera unos minutos antes de volver a intentarlo.';
  }
  if (text.includes('invalid email') || text.includes('unable to validate email')) {
    return 'Escribe un correo válido, por ejemplo nombre@correo.com.';
  }
  if (text.includes('email not confirmed')) {
    return 'Abre el enlace que enviamos a tu correo para confirmar tu cuenta.';
  }
  if (text.includes('signups not allowed') || text.includes('signup is disabled')) {
    return 'El registro por correo está desactivado temporalmente. Prueba con Google.';
  }
  if (
    text.includes('failed to fetch') ||
    text.includes('network') ||
    text.includes('timeout')
  ) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  }
  if (text.includes('redirect') || text.includes('url')) {
    return 'La dirección de retorno no está autorizada. Configura https://saveourdate.es/** en Supabase → Authentication → URL Configuration.';
  }
  return 'No se pudo completar el inicio de sesión. Inténtalo de nuevo en unos segundos.';
}
