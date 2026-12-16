import { useId, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Copy, Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { copyText } from '../../utils/clipboard';
import {
  getInAppBrowserName,
  type AuthIntent,
} from '../../features/auth/authRedirect';
import { GoogleMark } from '../ui/GoogleAuthButton';

interface AuthPanelProps {
  isLight: boolean;
  intent?: AuthIntent;
  subtitle?: string;
  showDemoGuest?: boolean;
}

export function AuthPanel({
  isLight,
  intent = 'browse',
  subtitle = 'Entra para reservar tu enlace único, crear tu árbol y recibir regalos en 3D.',
  showDemoGuest = true,
}: AuthPanelProps) {
  const signInWithGoogle = useSolsticioStore((s) => s.signInWithGoogle);
  const signInWithEmail = useSolsticioStore((s) => s.signInWithEmail);
  const emailId = useId();
  const [inAppName] = useState(() => getInAppBrowserName());
  const [email, setEmail] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [emailSent, setEmailSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async (role: 'owner' | 'guest' = 'owner') => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const result = await signInWithGoogle(role, intent);
      if (!result.ok) {
        setError(result.error ?? 'No se pudo iniciar sesión con Google.');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmail = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Escribe tu correo electrónico para enviarte el enlace.');
      return;
    }
    setIsEmailLoading(true);
    try {
      const result = await signInWithEmail(trimmed, intent);
      if (!result.ok) {
        setError(result.error ?? 'No se pudo enviar el enlace.');
        return;
      }
      const message =
        result.message ?? `Te enviamos un enlace mágico a ${trimmed}. Ábrelo en este dispositivo.`;
      setEmailSent(message);
      toast.success('Revisa tu correo', { description: trimmed });
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleCopyPageLink = async () => {
    const ok = await copyText(window.location.href);
    if (ok) {
      toast.success('Enlace copiado', {
        description: 'Pégalo en Safari o Chrome para continuar.',
      });
    } else {
      toast.error('No se pudo copiar', { description: window.location.href });
    }
  };

  const cardBorder = isLight ? 'border-[#191917]/12 bg-[#191917]/[0.03]' : 'border-white/12 bg-white/[0.03]';
  const divider = isLight ? 'bg-[#191917]/10' : 'bg-white/10';
  const inputClass = `w-full rounded-full border px-4 py-2.5 text-sm outline-none transition-colors ${
    isLight
      ? 'border-[#191917]/15 bg-white text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
      : 'border-white/15 bg-white/[0.05] text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65'
  }`;
  const primaryBtn = isLight
    ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2a2925]'
    : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]';
  const googleBtn = isLight
    ? 'border-[#191917]/15 bg-white text-[#191917] shadow-sm hover:bg-[#f4f2ec]'
    : 'border-white/15 bg-white text-[#151619] shadow-md hover:bg-[#f4efe6]';
  const alertClass = isLight
    ? 'border-amber-800/20 bg-amber-100/60 text-amber-950'
    : 'border-amber-300/25 bg-amber-300/10 text-amber-100';
  const errorClass = isLight
    ? 'border-red-800/20 bg-red-50 text-red-900'
    : 'border-red-300/25 bg-red-400/10 text-red-100';

  return (
    <div className={`rounded-2xl border p-5 text-center ${cardBorder}`}>
      <span className="micro-label opacity-65">Acceso seguro sin contraseña</span>
      <p className="mt-2 text-xs leading-relaxed opacity-75">{subtitle}</p>

      {inAppName && (
        <div
          role="status"
          className={`mt-3 rounded-xl border p-3 text-left text-[11px] leading-relaxed ${alertClass}`}
        >
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Estás dentro de {inAppName}. Google bloquea el inicio de sesión en navegadores
              integrados: abre la página en Safari o Chrome, o usa tu correo.
            </span>
          </p>
          <button
            type="button"
            onClick={() => void handleCopyPageLink()}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-current/20 px-2.5 py-1 text-[10.5px] font-medium"
          >
            <Copy className="h-3 w-3" />
            <span>Copiar enlace de esta página</span>
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className={`mt-3 rounded-xl border px-3 py-2 text-left text-[11px] leading-relaxed ${errorClass}`}
        >
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => void handleGoogle('owner')}
        disabled={isGoogleLoading || isEmailLoading}
        className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border px-5 py-3 text-sm font-medium transition-all disabled:cursor-wait disabled:opacity-60 ${googleBtn}`}
      >
        {isGoogleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GoogleMark className="h-4 w-4" />
        )}
        <span>{isGoogleLoading ? 'Abriendo Google…' : 'Continuar con Google'}</span>
      </button>

      {isSupabaseConfigured ? (
        <>
          <div className="my-4 flex items-center gap-2">
            <span className={`h-px flex-1 ${divider}`} />
            <span className="text-[10px] font-medium tracking-[0.16em] uppercase opacity-50">
              o usa tu correo
            </span>
            <span className={`h-px flex-1 ${divider}`} />
          </div>

          <form onSubmit={(event) => void handleEmail(event)} className="space-y-2 text-left">
            <label htmlFor={emailId} className="sr-only">
              Correo electrónico
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  id={emailId}
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailSent) setEmailSent(null);
                    if (error) setError(null);
                  }}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  inputMode="email"
                  enterKeyHint="send"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={isEmailLoading}
                  className={`${inputClass} pl-10`}
                />
              </div>
              <button
                type="submit"
                disabled={isEmailLoading || isGoogleLoading || !email.trim()}
                className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${primaryBtn}`}
              >
                {isEmailLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mail className="h-3.5 w-3.5" />
                )}
                <span>{isEmailLoading ? 'Enviando…' : emailSent ? 'Reenviar enlace' : 'Recibir enlace'}</span>
              </button>
            </div>
            <p className="px-1 text-[10.5px] leading-relaxed opacity-55">
              Te enviaremos un enlace mágico para entrar sin contraseña. Revisa también spam.
            </p>
            {emailSent && (
              <p
                role="status"
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                  isLight
                    ? 'border-emerald-800/20 bg-emerald-50 text-emerald-950'
                    : 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100'
                }`}
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{emailSent}</span>
              </p>
            )}
          </form>
        </>
      ) : (
        <div className="mt-4 space-y-2 border-t border-current/10 pt-3">
          <p className="text-[11px] leading-relaxed opacity-60">
            Modo Demo Local activo: agrega tus credenciales de Supabase en <code>.env</code> para
            habilitar Google y el enlace mágico por correo.
          </p>
          {showDemoGuest && (
            <button
              type="button"
              onClick={() => void handleGoogle('guest')}
              disabled={isGoogleLoading}
              className="cursor-pointer text-xs underline underline-offset-4 opacity-75 transition-opacity hover:opacity-100 disabled:opacity-45"
            >
              Simular entrada con Google como Amigo Invitado
            </button>
          )}
        </div>
      )}
    </div>
  );
}
