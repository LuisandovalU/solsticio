import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound, HelpCircle, LogOut, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { DEMO_GUEST_PROFILE, useSolsticioStore } from '../../store/useSolsticioStore';
import {
  GIFT_PAPER_PALETTE,
  GIFT_RIBBON_PALETTE,
  WAX_SEALS,
  type GiftArchetype,
  type WaxSealId,
} from '../../types/solsticio';
import { soundEngine } from '../../utils/soundEngine';
import { GoogleOneTapGate, UserAvatar } from './GoogleAuthButton';
import { isSupabaseConfigured } from '../../lib/supabase';

const ARCHETYPE_OPTIONS: Array<{
  id: GiftArchetype;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'atelier',
    title: 'Atelier',
    subtitle: 'Caja cuadrada algodón',
  },
  {
    id: 'hatbox',
    title: 'Maison',
    subtitle: 'Sombrerera cilíndrica',
  },
  {
    id: 'orb',
    title: 'Orbe',
    subtitle: 'Esfera cristal óptico',
  },
];

const SEAL_KEYS: WaxSealId[] = ['deseo', 'carino', 'gratitud', 'nostalgia'];

function ArchetypeGlyph({
  type,
  bodyColor,
  accentColor,
}: {
  type: GiftArchetype;
  bodyColor: string;
  accentColor: string;
}) {
  if (type === 'atelier') {
    return (
      <svg viewBox="0 0 44 44" className="h-9 w-9" fill="none">
        <rect
          x="9"
          y="15"
          width="26"
          height="21"
          rx="1.5"
          fill={bodyColor}
          stroke="currentColor"
          strokeOpacity="0.22"
        />
        <rect
          x="7.5"
          y="12"
          width="29"
          height="5"
          rx="1"
          fill={bodyColor}
          stroke="currentColor"
          strokeOpacity="0.28"
        />
        <rect x="20.2" y="12" width="3.6" height="24" fill={accentColor} />
        <path
          d="M22 12C19 7.5 14.5 8.5 16 11.5C17 13 22 12 22 12ZM22 12C25 7.5 29.5 8.5 28 11.5C27 13 22 12 22 12Z"
          stroke={accentColor}
          strokeWidth="2.1"
        />
      </svg>
    );
  }

  if (type === 'hatbox') {
    return (
      <svg viewBox="0 0 44 44" className="h-9 w-9" fill="none">
        <rect
          x="10"
          y="15"
          width="24"
          height="21"
          rx="4"
          fill={bodyColor}
          stroke="currentColor"
          strokeOpacity="0.24"
        />
        <rect x="10" y="23.5" width="24" height="4" fill={accentColor} />
        <rect
          x="8.5"
          y="12"
          width="27"
          height="4.8"
          rx="2.4"
          fill={bodyColor}
          stroke="currentColor"
          strokeOpacity="0.3"
        />
        <circle cx="22" cy="10.5" r="2.3" fill={accentColor} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 44" className="h-9 w-9" fill="none">
      <circle
        cx="22"
        cy="24"
        r="12.5"
        fill={bodyColor}
        fillOpacity="0.35"
        stroke={accentColor}
        strokeWidth="1.4"
      />
      <rect x="18.5" y="9" width="7" height="3.2" rx="1" fill={accentColor} />
      <path d="M22 17.5L25.8 24L22 30.5L18.2 24L22 17.5Z" fill={accentColor} />
    </svg>
  );
}

export function LeaveGiftModal() {
  const isOpen = useSolsticioStore((s) => s.isLeaveGiftOpen);
  const setLeaveGiftOpen = useSolsticioStore((s) => s.setLeaveGiftOpen);
  const submitGift = useSolsticioStore((s) => s.submitGift);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const urlVipToken = useSolsticioStore((s) => s.urlVipToken);
  const signInWithGoogle = useSolsticioStore((s) => s.signInWithGoogle);
  const switchDemoIdentity = useSolsticioStore((s) => s.switchDemoIdentity);
  const signOut = useSolsticioStore((s) => s.signOut);

  const [archetype, setArchetype] = useState<GiftArchetype>('atelier');
  const [message, setMessage] = useState('');
  const [seal, setSeal] = useState<WaxSealId>('deseo');
  const [bodyColor, setBodyColor] = useState(GIFT_PAPER_PALETTE[0].hex);
  const [accentColor, setAccentColor] = useState(GIFT_RIBBON_PALETTE[0].hex);
  const [secretAnswer, setSecretAnswer] = useState('');
  const [manualVipInput, setManualVipInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLight = atmosphere === 'marfil';
  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);

  const extractVipToken = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    try {
      if (trimmed.includes('vip=')) {
        const u = new URL(trimmed, window.location.origin);
        return u.searchParams.get('vip') ?? trimmed;
      }
    } catch {
      // Treat as raw token
    }
    return trimmed;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    const res = await submitGift({
      archetype,
      message,
      seal,
      bodyColor,
      accentColor,
      secretAnswer,
      vipToken: urlVipToken || extractVipToken(manualVipInput),
    });
    setIsSubmitting(false);

    if (!res.ok) {
      toast.error(res.error ?? 'No se pudo enviar el regalo.');
      return;
    }

    setMessage('');
    setSecretAnswer('');
    setManualVipInput('');

    if (res.status === 'pending') {
      void soundEngine.playAtmosphereShift();
      toast.success(`Ofrenda enviada a la bandeja de ${activeTree.ownerName}`, {
        description:
          '✓ Verificada libre de ofensas por IA. Caerá en el árbol en cuanto el anfitrión la apruebe.',
      });
    } else {
      void soundEngine.playGiftDropRelease();
      toast.success(`Regalo de ${authUser?.name ?? 'Invitado'} depositado`, {
        description: 'Haz clic sobre cualquier pieza del pedestal para abrir su tarjeta.',
      });
    }
  };

  const panelClass = isLight
    ? 'bg-[#f8f6f0]/95 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/92 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.62)]';

  const inputClass = isLight
    ? 'bg-white/80 border-[#191917]/14 text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
    : 'bg-white/[0.04] border-white/14 text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="leave-gift-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setLeaveGiftOpen(false)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[4px]"
        >
          <motion.div
            key="leave-gift-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-gift-title"
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`editorial-scroll relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-6 backdrop-blur-2xl sm:p-8 ${panelClass}`}
          >
            <button
              type="button"
              onClick={() => setLeaveGiftOpen(false)}
              aria-label="Cerrar ventana"
              className="absolute top-5 right-5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="micro-label opacity-60">
              Árbol de {activeTree.ownerName}
            </span>
            <h2
              id="leave-gift-title"
              className="font-serif-editorial mt-1 text-3xl leading-tight sm:text-4xl"
            >
              Dejar un regalo bajo el árbol
            </h2>
            <p className="mt-1 text-xs opacity-65">
              Identidad real verificada y escudo IA activo contra spam o mensajes hostiles.
            </p>

            {/* 1-TAP GOOGLE AUTH GATE (ZERO ANONYMOUS SENDERS) */}
            {!authUser ? (
              <div className="mt-6">
                <GoogleOneTapGate
                  isLight={isLight}
                  onSignIn={(role) => void signInWithGoogle(role)}
                />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {/* Verified Google Identity Card */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                    isLight
                      ? 'border-[#191917]/12 bg-white/65'
                      : 'border-white/12 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      name={authUser.name}
                      avatarUrl={authUser.avatarUrl}
                      sizeClass="h-8 w-8 text-xs"
                    />
                    <div>
                      <p className="text-xs font-semibold">{authUser.name}</p>
                      <p className="text-[10px] opacity-55">
                        Google verificado · {authUser.emailMasked}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isSupabaseConfigured && (
                      <button
                        type="button"
                        onClick={() =>
                          switchDemoIdentity(
                            authUser?.id === DEMO_GUEST_PROFILE.id ? 'owner' : 'guest'
                          )
                        }
                        className="cursor-pointer rounded-full border border-current/15 px-2.5 py-1 text-[10px] font-medium opacity-75 hover:opacity-100"
                      >
                        {authUser?.id === DEMO_GUEST_PROFILE.id
                          ? 'Volver a Anfitrión'
                          : 'Probar como Amigo'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      title="Cerrar sesión"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full opacity-55 hover:opacity-100"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Privacy Gate 1: Secret Question */}
                {!isOwner && activeTree.privacyMode === 'secret_question' && (
                  <div className="rounded-2xl border border-[#d8b777]/35 bg-[#d8b777]/10 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>Pregunta secreta de {activeTree.ownerName}</span>
                    </div>
                    <p className="mt-1 text-xs opacity-85">
                      {activeTree.secretQuestion ?? 'Responde la contraseña entre amigos'}
                    </p>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={secretAnswer}
                      onChange={(e) => setSecretAnswer(e.target.value)}
                      placeholder="Tu respuesta (sin importar mayúsculas o acentos)"
                      className={`mt-2 w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputClass}`}
                    />
                  </div>
                )}

                {/* Privacy Gate 2: Single-Use VIP WhatsApp Invite */}
                {!isOwner && activeTree.privacyMode === 'vip_invite' && (
                  <div className="rounded-2xl border border-[#d8b777]/35 bg-[#d8b777]/10 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>
                        {urlVipToken
                          ? '✦ Pase VIP de un solo uso activado'
                          : 'Árbol protegido con invitación VIP'}
                      </span>
                    </div>
                    {!urlVipToken && (
                      <input
                        type="text"
                        required
                        value={manualVipInput}
                        onChange={(e) => setManualVipInput(e.target.value)}
                        placeholder="Pega aquí tu código o enlace VIP de WhatsApp"
                        className={`mt-2 w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputClass}`}
                      />
                    )}
                  </div>
                )}

                {/* 1. 3D Piece Archetype Selector */}
                <div>
                  <label className="micro-label mb-2 block opacity-70">
                    1 · Pieza Escultórica
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {ARCHETYPE_OPTIONS.map((opt) => {
                      const selected = archetype === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setArchetype(opt.id)}
                          className={`flex cursor-pointer flex-col items-center rounded-2xl border p-3 text-center transition-all ${
                            selected
                              ? isLight
                                ? 'border-[#191917] bg-[#191917]/[0.05]'
                                : 'border-[#e8d3a6] bg-[#e8d3a6]/12'
                              : isLight
                                ? 'border-[#191917]/12 hover:border-[#191917]/30'
                                : 'border-white/10 hover:border-white/25'
                          }`}
                        >
                          <ArchetypeGlyph
                            type={opt.id}
                            bodyColor={bodyColor}
                            accentColor={accentColor}
                          />
                          <span className="font-serif-editorial mt-1.5 text-lg leading-none">
                            {opt.title}
                          </span>
                          <span className="mt-1 text-[10px] leading-tight opacity-60">
                            {opt.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Wax Seal Selector */}
                <div>
                  <label className="micro-label mb-2 block opacity-70">
                    2 · Sello de Lacre
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SEAL_KEYS.map((key) => {
                      const s = WAX_SEALS[key];
                      const active = seal === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSeal(key)}
                          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                            active
                              ? isLight
                                ? 'border-[#191917] bg-[#191917] text-[#f7f5ef]'
                                : 'border-[#e8d3a6] bg-[#e8d3a6] text-[#141519]'
                              : isLight
                                ? 'border-[#191917]/14 opacity-75 hover:opacity-100'
                                : 'border-white/12 opacity-75 hover:opacity-100'
                          }`}
                        >
                          <span>{s.symbol}</span>
                          <span>{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Curated Paper/Crystal & Ribbon/Metal Palettes */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="micro-label mb-2 block opacity-70">
                      {archetype === 'orb' ? 'Tinte del Cristal' : 'Papel Algodón'}
                    </span>
                    <div className="flex items-center gap-2">
                      {GIFT_PAPER_PALETTE.map((swatch) => {
                        const active = bodyColor === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatch.name}
                            aria-label={swatch.name}
                            onClick={() => setBodyColor(swatch.hex)}
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-7 w-7 cursor-pointer rounded-full border transition-transform ${
                              active
                                ? 'scale-115 border-current ring-2 ring-current/40'
                                : 'border-black/20 opacity-85 hover:scale-105'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="micro-label mb-2 block opacity-70">
                      {archetype === 'orb' ? 'Corona Metálica' : 'Lazo Satinado'}
                    </span>
                    <div className="flex items-center gap-2">
                      {GIFT_RIBBON_PALETTE.map((swatch) => {
                        const active = accentColor === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatch.name}
                            aria-label={swatch.name}
                            onClick={() => setAccentColor(swatch.hex)}
                            style={{ backgroundColor: swatch.hex }}
                            className={`h-7 w-7 cursor-pointer rounded-full border transition-transform ${
                              active
                                ? 'scale-115 border-current ring-2 ring-current/40'
                                : 'border-black/20 opacity-85 hover:scale-105'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 4. Dedication Message (Sender identity comes strictly from Google OAuth) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="gift-message" className="micro-label opacity-70">
                      Dedicatoria
                    </label>
                    <span className="text-[11px] tabular-nums opacity-55">
                      {message.length} / 220
                    </span>
                  </div>
                  <textarea
                    id="gift-message"
                    rows={3}
                    maxLength={220}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Escribe un deseo, un recuerdo o una nota de gratitud para iluminar este invierno..."
                    className={`font-serif-editorial w-full resize-none rounded-xl border px-3.5 py-2.5 text-lg leading-snug outline-none transition-colors ${inputClass}`}
                  />
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] opacity-55">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Moderación IA activa · Máx. 2 regalos por cuenta · Sin enlaces ni
                      teléfonos
                    </span>
                  </div>
                </div>

                {/* Submit CTA */}
                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setLeaveGiftOpen(false)}
                    className="cursor-pointer rounded-full px-4 py-2.5 text-xs font-medium opacity-70 transition-opacity hover:opacity-100"
                  >
                    Cancelar
                  </button>
                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.97 }}
                    className={`cursor-pointer rounded-full px-6 py-2.5 text-sm font-medium tracking-wide transition-colors disabled:opacity-45 ${
                      isLight
                        ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2c2b27]'
                        : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]'
                    }`}
                  >
                    {isSubmitting ? 'Verificando con IA…' : 'Depositar en el pedestal'}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
