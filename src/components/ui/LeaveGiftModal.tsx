import { useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, HelpCircle, KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { DEMO_GUEST_PROFILE, useSolsticioStore } from '../../store/useSolsticioStore';
import {
  GIFT_ARCHETYPE_META,
  WAX_SEALS,
  type BowStyle,
  type GiftArchetype,
  type GiftCharm,
  type GiftColorSwatch,
  type GiftPattern,
  type RibbonStyle,
  type WaxSealId,
} from '../../types/solsticio';
import { giftLookOf, randomGiftLook } from '../../utils/giftLook';
import { soundEngine } from '../../utils/soundEngine';
import { UserAvatar } from './GoogleAuthButton';
import { AuthPanel } from '../auth/AuthPanel';
import { GiftPreviewStage } from '../canvas/GiftPreviewStage';
import { isSupabaseConfigured } from '../../lib/supabase';

const CURATED_ARCHETYPES: readonly GiftArchetype[] = ['atelier', 'hatbox', 'cofre', 'orb'];

const CURATED_BODY_SWATCHES: readonly GiftColorSwatch[] = [
  { id: 'marfil', name: 'Algodón Marfil', hex: '#efeae0' },
  { id: 'champan', name: 'Lino Champán', hex: '#d9c7a4' },
  { id: 'pino', name: 'Pino Noble', hex: '#2d4c3e' },
  { id: 'carmesi', name: 'Rojo Laca', hex: '#7a2229' },
  { id: 'terracota', name: 'Arcilla Cálida', hex: '#a5543e' },
  { id: 'noche', name: 'Azul Noche', hex: '#243656' },
  { id: 'hielo', name: 'Azul Hielo', hex: '#8ea4b5' },
  { id: 'obsidiana', name: 'Obsidiana', hex: '#222428' },
];

const CURATED_RIBBON_SWATCHES: readonly GiftColorSwatch[] = [
  { id: 'oro', name: 'Oro Champán', hex: '#d8b777' },
  { id: 'seda', name: 'Seda Marfil', hex: '#f4efe4' },
  { id: 'rojo', name: 'Carmesí Satén', hex: '#99262c' },
  { id: 'bosque', name: 'Verde Bosque', hex: '#254235' },
  { id: 'plata', name: 'Plata Fría', hex: '#cfd3da' },
  { id: 'cobre', name: 'Cobre Bruñido', hex: '#b86f49' },
];

const CURATED_PATTERNS: ReadonlyArray<{ id: GiftPattern; label: string }> = [
  { id: 'liso', label: 'Liso' },
  { id: 'raya', label: 'Raya fina' },
  { id: 'constelacion', label: 'Estrellas' },
];

type RibbonPresetId = 'clasico' | 'gala' | 'minimal';

const RIBBON_PRESETS: ReadonlyArray<{
  id: RibbonPresetId;
  label: string;
  ribbonStyle: RibbonStyle;
  bowStyle: BowStyle;
  charm: GiftCharm;
}> = [
  { id: 'clasico', label: 'Lazo clásico', ribbonStyle: 'cruz', bowStyle: 'lazo', charm: 'ninguno' },
  { id: 'gala', label: 'Rosetón gala', ribbonStyle: 'cruz', bowStyle: 'roseton', charm: 'estrella' },
  { id: 'minimal', label: 'Banda sutil', ribbonStyle: 'banda', bowStyle: 'nudo', charm: 'ninguno' },
];

const CURATED_SEALS: readonly WaxSealId[] = ['deseo', 'carino', 'gratitud', 'nostalgia'];

type MobileStudioTab = 'pieza' | 'cinta' | 'carta';

const MOBILE_TABS: ReadonlyArray<{ id: MobileStudioTab; label: string }> = [
  { id: 'pieza', label: '1 · Pieza y color' },
  { id: 'cinta', label: '2 · Cinta y sello' },
  { id: 'carta', label: '3 · Dedicatoria' },
];

export function LeaveGiftModal() {
  const isOpen = useSolsticioStore((s) => s.isLeaveGiftOpen);
  const setLeaveGiftOpen = useSolsticioStore((s) => s.setLeaveGiftOpen);
  const submitGift = useSolsticioStore((s) => s.submitGift);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const urlVipToken = useSolsticioStore((s) => s.urlVipToken);
  const switchDemoIdentity = useSolsticioStore((s) => s.switchDemoIdentity);
  const signOut = useSolsticioStore((s) => s.signOut);

  const [archetype, setArchetype] = useState<GiftArchetype>('atelier');
  const [message, setMessage] = useState('');
  const [seal, setSeal] = useState<WaxSealId>('deseo');
  const [bodyColor, setBodyColor] = useState(CURATED_BODY_SWATCHES[0].hex);
  const [accentColor, setAccentColor] = useState(CURATED_RIBBON_SWATCHES[2].hex);
  const [pattern, setPattern] = useState<GiftPattern>('liso');
  const [ribbonStyle, setRibbonStyle] = useState<RibbonStyle>('cruz');
  const [bowStyle, setBowStyle] = useState<BowStyle>('lazo');
  const [charm, setCharm] = useState<GiftCharm>('ninguno');
  const [secretAnswer, setSecretAnswer] = useState('');
  const [manualVipInput, setManualVipInput] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Mobile studio step state: keeps the 3D preview pinned above while switching categories with zero scrolling
  const [mobileTab, setMobileTab] = useState<MobileStudioTab>('pieza');
  const [isTypingMobile, setIsTypingMobile] = useState(false);
  const messageInputRef = useRef<HTMLTextAreaElement>(null);

  const isLight = atmosphere === 'marfil';
  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);
  const isOrb = archetype === 'orb';

  const activePreset: RibbonPresetId = useMemo(() => {
    if (bowStyle === 'roseton') return 'gala';
    if (ribbonStyle === 'banda' && bowStyle === 'nudo') return 'minimal';
    return 'clasico';
  }, [ribbonStyle, bowStyle]);

  const applyPreset = (presetId: RibbonPresetId) => {
    const found = RIBBON_PRESETS.find((p) => p.id === presetId) ?? RIBBON_PRESETS[0];
    setRibbonStyle(found.ribbonStyle);
    setBowStyle(found.bowStyle);
    setCharm(found.charm);
  };

  const handleSelectArchetype = (next: GiftArchetype) => {
    setArchetype(next);
    if (next === 'orb') {
      setPattern('liso');
      setCharm('ninguno');
    } else if (bowStyle === 'sin') {
      setBowStyle('lazo');
      setRibbonStyle('cruz');
    }
  };

  const look = useMemo(
    () =>
      giftLookOf({
        archetype,
        seal,
        bodyColor,
        accentColor,
        pattern,
        ribbonStyle,
        bowStyle,
        charm,
      }),
    [archetype, seal, bodyColor, accentColor, pattern, ribbonStyle, bowStyle, charm]
  );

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

  const applySurprise = () => {
    const next = randomGiftLook();
    setArchetype(next.archetype);
    setSeal(next.seal);
    setBodyColor(next.bodyColor);
    setAccentColor(next.accentColor);
    setPattern(next.pattern);
    setRibbonStyle(next.ribbonStyle);
    setBowStyle(next.bowStyle);
    setCharm(next.charm);
  };

  const goToDedicationTab = () => {
    setMobileTab('carta');
    window.setTimeout(() => {
      messageInputRef.current?.focus();
    }, 60);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!message.trim()) {
      setMobileTab('carta');
      toast('Escribe tu dedicatoria', {
        description: 'Añade un deseo o mensaje breve antes de dejar tu regalo en el árbol.',
      });
      window.setTimeout(() => messageInputRef.current?.focus(), 60);
      return;
    }

    if (!isOwner && activeTree.privacyMode === 'secret_question' && !secretAnswer.trim()) {
      setMobileTab('carta');
      toast.error('Responde la pregunta secreta del anfitrión para continuar.');
      return;
    }

    if (
      !isOwner &&
      activeTree.privacyMode === 'vip_invite' &&
      !urlVipToken &&
      !extractVipToken(manualVipInput)
    ) {
      setMobileTab('carta');
      toast.error('Ingresa tu código o enlace de invitación VIP.');
      return;
    }

    setIsSubmitting(true);
    const res = await submitGift({
      archetype,
      message,
      seal,
      bodyColor,
      accentColor,
      pattern,
      ribbonStyle,
      bowStyle,
      charm,
      secretAnswer,
      vipToken: urlVipToken || extractVipToken(manualVipInput),
      isAnonymous,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      toast.error(res.error ?? 'No se pudo enviar el regalo.');
      return;
    }

    setMessage('');
    setSecretAnswer('');
    setManualVipInput('');
    setMobileTab('pieza');

    if (res.status === 'pending') {
      void soundEngine.playAtmosphereShift();
      toast.success(`Regalo enviado a ${activeTree.ownerName}`, {
        description: 'Caerá bajo el árbol en cuanto el anfitrión lo apruebe.',
      });
    } else {
      void soundEngine.playGiftDropRelease();
      toast.success(`Regalo de ${authUser?.name ?? 'Invitado'} depositado`, {
        description: 'Toca cualquier regalo bajo el árbol para abrir su tarjeta.',
      });
    }
  };

  const panelClass = isLight
    ? 'bg-[#f8f6f0]/97 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/96 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.65)]';

  const inputClass = isLight
    ? 'bg-white/85 border-[#191917]/14 text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
    : 'bg-white/[0.04] border-white/14 text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65';

  const chip = (active: boolean) =>
    `cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-all ${
      active
        ? isLight
          ? 'border-[#191917] bg-[#191917] text-[#f7f5ef]'
          : 'border-[#e8d3a6] bg-[#e8d3a6] text-[#141519]'
        : isLight
          ? 'border-[#191917]/14 opacity-75 hover:opacity-100'
          : 'border-white/12 opacity-75 hover:opacity-100'
    }`;

  const primaryBtnClass = isLight
    ? 'bg-[#191917] text-[#f8f6f0]'
    : 'bg-[#e8d3a6] text-[#141519]';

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
          className="fixed inset-0 z-40 flex h-[100dvh] items-end justify-center bg-black/50 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[6px] sm:items-center sm:p-4"
        >
          <motion.div
            key="leave-gift-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-gift-title"
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative flex max-h-[85dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border backdrop-blur-2xl sm:rounded-3xl ${panelClass}`}
          >
            {/* Compact Fixed Header with integrated user chip (saves ~60px vertical space on mobile) */}
            <div
              className={`flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3 sm:px-6 sm:py-3.5 ${
                isLight ? 'border-[#191917]/8' : 'border-white/8'
              }`}
            >
              <div className="min-w-0">
                <h2
                  id="leave-gift-title"
                  className="font-serif-editorial truncate text-xl leading-tight sm:text-2xl"
                >
                  Dejar un regalo
                </h2>
                <p className="truncate text-[10.5px] opacity-55">
                  Árbol de {activeTree.ownerName}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {authUser && (
                  <div
                    className={`flex items-center gap-1.5 rounded-full border py-1 pr-1.5 pl-1.5 ${
                      isLight
                        ? 'border-[#191917]/10 bg-white/65'
                        : 'border-white/10 bg-white/[0.04]'
                    }`}
                  >
                    <UserAvatar
                      name={authUser.name}
                      avatarUrl={authUser.avatarUrl}
                      sizeClass="h-5 w-5 text-[9.5px]"
                    />
                    <span className="max-w-20 truncate text-[11px] font-medium sm:max-w-28">
                      {authUser.name.split(' ')[0]}
                    </span>
                    {!isSupabaseConfigured && (
                      <button
                        type="button"
                        onClick={() =>
                          switchDemoIdentity(
                            authUser.id === DEMO_GUEST_PROFILE.id ? 'owner' : 'guest'
                          )
                        }
                        className="cursor-pointer rounded-full border border-current/15 px-2 py-0.5 text-[9.5px] font-medium opacity-75 hover:opacity-100"
                      >
                        {authUser.id === DEMO_GUEST_PROFILE.id ? 'Anfitrión' : 'Amigo'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      title="Cerrar sesión"
                      className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full opacity-50 hover:opacity-100"
                    >
                      <LogOut className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setLeaveGiftOpen(false)}
                  aria-label="Cerrar ventana"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!authUser ? (
              <div className="editorial-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-7">
                <AuthPanel
                  isLight={isLight}
                  intent="gift"
                  subtitle={`Entra para dejar tu regalo en el árbol de ${activeTree.ownerName}.`}
                />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                {/* Split Studio Viewport:
                    - Mobile (< md): Top Pinned 3D Stage (NEVER scrolls away) + 3 instant tabs below.
                    - Desktop (>= md): Left Pinned 3D Stage (NEVER scrolls away) + Right independent controls column. */}
                <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(270px,0.92fr)_1.08fr]">
                  {/* PINNED LIVE 3D PREVIEW STAGE (Outside scroll container on ALL devices!) */}
                  <div className="shrink-0 px-4 pt-3 md:flex md:flex-col md:justify-center md:py-5 md:pr-2 md:pl-6">
                    <GiftPreviewStage
                      look={look}
                      message={message}
                      isLight={isLight}
                      compact={isTypingMobile}
                      onSurprise={applySurprise}
                    />
                  </div>

                  {/* RIGHT / BOTTOM CONTROLS AREA */}
                  <div className="flex min-h-0 flex-1 flex-col">
                    {/* Mobile & Narrow-Pane Segmented Studio Bar (< md) */}
                    <div className="shrink-0 px-4 pt-2.5 pb-1 md:hidden">
                      <div
                        role="tablist"
                        aria-label="Pasos de personalización"
                        className={`grid grid-cols-3 rounded-full border p-0.5 ${
                          isLight
                            ? 'border-[#191917]/10 bg-[#191917]/[0.04]'
                            : 'border-white/10 bg-white/[0.04]'
                        }`}
                      >
                        {MOBILE_TABS.map((tab) => {
                          const active = mobileTab === tab.id;
                          const hasMessageDot = tab.id === 'carta' && message.trim().length > 0;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setMobileTab(tab.id)}
                              className={`relative cursor-pointer rounded-full px-2 py-1.5 text-[11px] font-medium transition-colors ${
                                active ? '' : 'opacity-65 hover:opacity-100'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="mobile-gift-studio-tab"
                                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                                  className={`absolute inset-0 rounded-full ${primaryBtnClass}`}
                                />
                              )}
                              <span
                                className={`relative z-10 inline-flex items-center justify-center gap-1 ${
                                  active
                                    ? isLight
                                      ? 'text-[#f8f6f0]'
                                      : 'text-[#141519]'
                                    : ''
                                }`}
                              >
                                <span>{tab.label}</span>
                                {hasMessageDot && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Controls Tray (Zero scroll needed per tab on mobile; independent right-only scroll on desktop) */}
                    <div className="editorial-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2.5 md:space-y-4 md:px-6 md:py-5">
                      {/* TAB 1 (Mobile) / SECTION 1 (Desktop): FORMA + COLOR DE CAJA */}
                      <div
                        className={`${
                          mobileTab === 'pieza' ? 'space-y-3' : 'hidden'
                        } md:block md:space-y-3.5`}
                      >
                        <fieldset>
                          <legend className="micro-label mb-1.5 opacity-60">Forma</legend>
                          <div className="grid grid-cols-4 gap-1.5">
                            {CURATED_ARCHETYPES.map((id) => {
                              const meta = GIFT_ARCHETYPE_META[id];
                              const selected = archetype === id;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => handleSelectArchetype(id)}
                                  className={`cursor-pointer rounded-xl border px-2 py-2 text-center transition-all ${
                                    selected
                                      ? isLight
                                        ? 'border-[#191917] bg-[#191917]/[0.06]'
                                        : 'border-[#e8d3a6] bg-[#e8d3a6]/14'
                                      : isLight
                                        ? 'border-[#191917]/12 opacity-80 hover:opacity-100'
                                        : 'border-white/10 opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  <span className="font-serif-editorial block text-base leading-none">
                                    {meta.title}
                                  </span>
                                  <span className="mt-1 block truncate text-[9.5px] opacity-55">
                                    {meta.subtitle}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </fieldset>

                        <fieldset>
                          <legend className="micro-label mb-1.5 opacity-60">
                            {isOrb ? 'Tinte del cristal' : 'Color y acabado'}
                          </legend>
                          <div className="flex flex-wrap items-center gap-2">
                            {CURATED_BODY_SWATCHES.map((swatch) => (
                              <button
                                key={swatch.id}
                                type="button"
                                title={swatch.name}
                                aria-label={swatch.name}
                                aria-pressed={bodyColor === swatch.hex}
                                onClick={() => setBodyColor(swatch.hex)}
                                style={{ backgroundColor: swatch.hex }}
                                className={`h-7 w-7 cursor-pointer rounded-full border transition-transform md:h-6 md:w-6 ${
                                  bodyColor === swatch.hex
                                    ? 'scale-110 border-current ring-2 ring-current/35'
                                    : 'border-black/25 hover:scale-105'
                                }`}
                              />
                            ))}
                          </div>
                          {!isOrb && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {CURATED_PATTERNS.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setPattern(p.id)}
                                  className={chip(pattern === p.id)}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </fieldset>
                      </div>

                      {/* TAB 2 (Mobile) / SECTION 2 (Desktop): CINTA, MOÑO Y SELLO */}
                      <div
                        className={`${
                          mobileTab === 'cinta' ? 'space-y-3' : 'hidden'
                        } md:block md:space-y-3.5`}
                      >
                        <fieldset>
                          <legend className="micro-label mb-1.5 opacity-60">
                            {isOrb ? 'Corona metálica' : 'Cinta y moño'}
                          </legend>
                          <div className="flex flex-wrap items-center gap-2">
                            {CURATED_RIBBON_SWATCHES.map((swatch) => (
                              <button
                                key={swatch.id}
                                type="button"
                                title={swatch.name}
                                aria-label={swatch.name}
                                aria-pressed={accentColor === swatch.hex}
                                onClick={() => setAccentColor(swatch.hex)}
                                style={{ backgroundColor: swatch.hex }}
                                className={`h-7 w-7 cursor-pointer rounded-full border transition-transform md:h-6 md:w-6 ${
                                  accentColor === swatch.hex
                                    ? 'scale-110 border-current ring-2 ring-current/35'
                                    : 'border-black/25 hover:scale-105'
                                }`}
                              />
                            ))}
                          </div>
                          {!isOrb && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {RIBBON_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => applyPreset(preset.id)}
                                  className={chip(activePreset === preset.id)}
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </fieldset>

                        <fieldset>
                          <legend className="micro-label mb-1.5 opacity-60">Sello de lacre</legend>
                          <div className="grid grid-cols-4 gap-1.5">
                            {CURATED_SEALS.map((key) => {
                              const s = WAX_SEALS[key];
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setSeal(key)}
                                  className={`${chip(seal === key)} whitespace-nowrap !px-2`}
                                >
                                  {s.symbol} {s.label}
                                </button>
                              );
                            })}
                          </div>
                        </fieldset>
                      </div>

                      {/* TAB 3 (Mobile) / SECTION 3 (Desktop): DEDICATORIA Y ACCESO */}
                      <div
                        className={`${
                          mobileTab === 'carta' ? 'space-y-3' : 'hidden'
                        } md:block md:space-y-3`}
                      >
                        {!isOwner && activeTree.privacyMode === 'secret_question' && (
                          <div className="rounded-2xl border border-[#d8b777]/35 bg-[#d8b777]/10 p-3">
                            <div className="flex items-center gap-1.5 text-xs font-semibold">
                              <HelpCircle className="h-3.5 w-3.5" />
                              <span>
                                {activeTree.secretQuestion ?? 'Pregunta secreta del anfitrión'}
                              </span>
                            </div>
                            <input
                              type="text"
                              maxLength={80}
                              value={secretAnswer}
                              onChange={(e) => setSecretAnswer(e.target.value)}
                              placeholder="Escribe la respuesta"
                              className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputClass}`}
                            />
                          </div>
                        )}

                        {!isOwner && activeTree.privacyMode === 'vip_invite' && (
                          <div className="rounded-2xl border border-[#d8b777]/35 bg-[#d8b777]/10 p-3">
                            <div className="flex items-center gap-1.5 text-xs font-semibold">
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>
                                {urlVipToken
                                  ? 'Invitación VIP activa'
                                  : 'Código de invitación VIP'}
                              </span>
                            </div>
                            {!urlVipToken && (
                              <input
                                type="text"
                                value={manualVipInput}
                                onChange={(e) => setManualVipInput(e.target.value)}
                                placeholder="Pega tu enlace o código VIP"
                                className={`mt-2 w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputClass}`}
                              />
                            )}
                          </div>
                        )}

                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label htmlFor="gift-message" className="micro-label opacity-60">
                              Dedicatoria
                            </label>
                            <span className="text-[11px] tabular-nums opacity-50">
                              {message.length} / 220
                            </span>
                          </div>
                          <textarea
                            ref={messageInputRef}
                            id="gift-message"
                            rows={3}
                            maxLength={220}
                            value={message}
                            onFocus={() => setIsTypingMobile(true)}
                            onBlur={() => setIsTypingMobile(false)}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Escribe un deseo o mensaje especial..."
                            className={`font-serif-editorial w-full resize-none rounded-xl border px-3.5 py-2 text-lg leading-snug outline-none ${inputClass}`}
                          />
                          <div className="mt-1 flex items-center gap-1.5 text-[10.5px] opacity-50">
                            <ShieldCheck className="h-3 w-3 shrink-0" />
                            <span>Tu carta queda sellada en el regalo bajo el árbol.</span>
                          </div>
                          <label className="mt-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-current/12 px-3 py-2">
                            <span>
                              <span className="block text-xs font-medium">
                                Enviar como anónimo
                              </span>
                              <span className="block text-[10.5px] opacity-55">
                                Tu nombre no se mostrará en el árbol ni en la tarjeta.
                              </span>
                            </span>
                            <input
                              type="checkbox"
                              checked={isAnonymous}
                              onChange={(e) => setIsAnonymous(e.target.checked)}
                              aria-label="Enviar como anónimo"
                              className="h-4 w-4 shrink-0 accent-[#d8b777]"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dedicated Non-Overlapping Footer:
                    - Mobile (< md): contextual Next/Back step flow while keeping direct tab taps free.
                    - Desktop (>= md): direct Cancel + Submit actions. */}
                <div
                  className={`shrink-0 border-t px-4 py-3 sm:px-6 ${
                    isLight
                      ? 'border-[#191917]/10 bg-[#f8f6f0]'
                      : 'border-white/10 bg-[#121620]'
                  }`}
                >
                  {/* Mobile Footer (< md) */}
                  <div className="flex items-center justify-between gap-2 md:hidden">
                    {mobileTab === 'pieza' ? (
                      <button
                        type="button"
                        onClick={() => setLeaveGiftOpen(false)}
                        className="cursor-pointer rounded-full px-3.5 py-2 text-xs font-medium opacity-70 hover:opacity-100"
                      >
                        Cancelar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setMobileTab(mobileTab === 'carta' ? 'cinta' : 'pieza')
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-2 text-xs font-medium opacity-75 hover:opacity-100"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{mobileTab === 'carta' ? 'Cinta y sello' : 'Pieza'}</span>
                      </button>
                    )}

                    {mobileTab === 'pieza' && !message.trim() ? (
                      <button
                        type="button"
                        onClick={() => setMobileTab('cinta')}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold tracking-wide ${primaryBtnClass}`}
                      >
                        <span>Siguiente: Cinta</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : mobileTab === 'cinta' && !message.trim() ? (
                      <button
                        type="button"
                        onClick={goToDedicationTab}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold tracking-wide ${primaryBtnClass}`}
                      >
                        <span>Escribir dedicatoria</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <motion.button
                        type="submit"
                        disabled={isSubmitting}
                        whileTap={{ scale: 0.97 }}
                        className={`cursor-pointer rounded-full px-5 py-2.5 text-xs font-semibold tracking-wide disabled:opacity-45 ${primaryBtnClass}`}
                      >
                        {isSubmitting ? 'Enviando…' : 'Dejar regalo en el árbol'}
                      </motion.button>
                    )}
                  </div>

                  {/* Desktop Footer (>= md) */}
                  <div className="hidden items-center justify-end gap-2.5 md:flex">
                    <button
                      type="button"
                      onClick={() => setLeaveGiftOpen(false)}
                      className="cursor-pointer rounded-full px-4 py-2 text-xs font-medium opacity-70 hover:opacity-100"
                    >
                      Cancelar
                    </button>
                    <motion.button
                      type="submit"
                      disabled={isSubmitting}
                      whileHover={{ scale: 1.015 }}
                      whileTap={{ scale: 0.97 }}
                      className={`cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold tracking-wide disabled:opacity-45 ${primaryBtnClass}`}
                    >
                      {isSubmitting ? 'Enviando…' : 'Dejar regalo en el árbol'}
                    </motion.button>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
