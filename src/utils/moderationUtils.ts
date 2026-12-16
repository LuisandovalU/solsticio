/**
 * Client-side cryptographic normalization & pre-flight text shield
 * Mirrors `supabase/functions/submit-gift/index.ts` bit-for-bit so SHA-256 secret answer hashes
 * generated when configuring a tree match the Edge Function verifier identically, and so
 * Local Demo Mode enforces the exact same anti-troll protections.
 */

const INVISIBLE_CHARS_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const URL_OR_LINK_RE =
  /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|gg|me|ly|co|app|link|click|info|biz|ru|cn|tk|dev|ai)(\/|\b)|bit\.ly|t\.me|wa\.me|tinyurl\.com)/i;

const EMAIL_IN_TEXT_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '|': 'i',
};

const BANNED_LEET_ROOTS = [
  'puto',
  'puta',
  'pendej',
  'imbecil',
  'idiota',
  'estupid',
  'mierda',
  'cabron',
  'chinga',
  'verga',
  'culer',
  'malparid',
  'marica',
  'maricon',
  'zorra',
  'basura',
  'suicid',
  'matate',
  'mueret',
  'fuck',
  'bitch',
  'asshole',
  'killurself',
  'kys',
];

export function normalizeSecretAnswer(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function hashSecretAnswerSha256(answer: string): Promise<string> {
  const normalized = normalizeSecretAnswer(answer);
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sanitizeGiftMessage(raw: string): {
  ok: boolean;
  clean: string;
  error?: string;
} {
  const clean = raw
    .normalize('NFKC')
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length < 2 || clean.length > 220) {
    return {
      ok: false,
      clean,
      error: 'Tu dedicatoria debe tener entre 2 y 220 caracteres.',
    };
  }

  if (URL_OR_LINK_RE.test(clean) || EMAIL_IN_TEXT_RE.test(clean)) {
    return {
      ok: false,
      clean,
      error: 'Por seguridad no se permiten enlaces web, correos ni dominios en las cartas.',
    };
  }

  const phoneCandidates = clean.match(/(?:\+?\d[\d\s().-]{6,}\d)/g);
  if (phoneCandidates && phoneCandidates.some((c) => c.replace(/\D/g, '').length >= 7)) {
    return {
      ok: false,
      clean,
      error: 'Por privacidad no incluyas números telefónicos en la dedicatoria.',
    };
  }

  const nfkc = clean.toLowerCase();
  let mapped = '';
  for (const ch of nfkc) {
    mapped += LEET_MAP[ch] ?? ch;
  }
  const folded = mapped
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/[^a-z0-9]/g, '');

  if (BANNED_LEET_ROOTS.some((root) => folded.includes(root))) {
    return {
      ok: false,
      clean,
      error:
        'Tu mensaje contiene lenguaje ofensivo o inapropiado. Solsticio es un espacio de afecto.',
    };
  }

  return { ok: true, clean };
}

export function slugifyTreeName(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base.length >= 3 ? base : `solsticio-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateVipToken(): string {
  const arr = new Uint8Array(12);
  crypto.getRandomValues(arr);
  return (
    'vip_' +
    Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function isTreeTimeLocked(unlockAt?: string | null): boolean {
  if (!unlockAt) return false;
  const ts = new Date(unlockAt).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

export function formatUnlockDateEditorial(unlockAt?: string | null): string {
  if (!unlockAt) return '';
  try {
    return new Date(unlockAt).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '25 de diciembre';
  }
}
