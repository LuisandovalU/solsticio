import { isSupabaseConfigured } from '../../lib/supabase';

export function GoogleMark({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.24 1.26-.97 2.33-2.06 3.05l3.33 2.58c1.94-1.79 3.06-4.43 3.06-7.55 0-.73-.07-1.43-.19-2.1H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.33-2.58c-.92.62-2.1.99-3.44.99-2.64 0-4.88-1.78-5.68-4.18l-3.43 2.65C4.57 19.75 8.01 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.32 13.76A6.04 6.04 0 0 1 6 12c0-.61.11-1.21.32-1.76L2.89 7.59A9.98 9.98 0 0 0 2 12c0 1.61.39 3.14 1.07 4.49l3.25-2.73z"
      />
      <path
        fill="#4285F4"
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2 8.01 2 4.57 4.25 2.89 7.59l3.43 2.65c.8-2.4 3.04-4.18 5.68-4.18z"
      />
    </svg>
  );
}

export function UserAvatar({
  name,
  avatarUrl,
  sizeClass = 'h-7 w-7 text-xs',
}: {
  name: string;
  avatarUrl?: string | null;
  sizeClass?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover ring-1 ring-current/20`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-current/20 bg-[#d8b777]/20 font-medium tracking-wider text-current`}
    >
      {initials || 'S'}
    </span>
  );
}

export function GoogleOneTapGate({
  isLight,
  onSignIn,
  subtitle = 'Para evitar trolls y anónimos, cada regalo lleva tu nombre y foto real verificada por Google.',
  showDemoGuest = true,
}: {
  isLight: boolean;
  onSignIn: (demoRole?: 'owner' | 'guest') => void;
  subtitle?: string;
  showDemoGuest?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 text-center ${
        isLight
          ? 'border-[#191917]/12 bg-[#191917]/[0.03]'
          : 'border-white/12 bg-white/[0.03]'
      }`}
    >
      <span className="micro-label opacity-65">Identidad Verificada · 1 Toque</span>
      <p className="mt-2 text-xs leading-relaxed opacity-75">{subtitle}</p>

      <button
        type="button"
        onClick={() => onSignIn('owner')}
        className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border px-5 py-3 text-sm font-medium transition-all ${
          isLight
            ? 'border-[#191917]/15 bg-white text-[#191917] shadow-sm hover:bg-[#f4f2ec]'
            : 'border-white/15 bg-white text-[#151619] shadow-md hover:bg-[#f4efe6]'
        }`}
      >
        <GoogleMark className="h-4 w-4" />
        <span>Continuar con Google</span>
      </button>

      {!isSupabaseConfigured && showDemoGuest && (
        <div className="mt-3 flex flex-col items-center gap-1.5 border-t border-current/10 pt-3">
          <span className="text-[11px] opacity-55">
            Modo Demo Local activo (sin `.env` de Supabase):
          </span>
          <button
            type="button"
            onClick={() => onSignIn('guest')}
            className="cursor-pointer text-xs underline underline-offset-4 opacity-75 transition-opacity hover:opacity-100"
          >
            Simular entrada con Google como Amigo Invitado
          </button>
        </div>
      )}
    </div>
  );
}
