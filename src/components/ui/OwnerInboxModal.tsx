import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  DB_TO_EDITION,
  GIFT_ARCHETYPE_META,
  PRIVACY_MODE_META,
  WAX_SEALS,
  type PrivacyMode,
} from '../../types/solsticio';
import { UserAvatar } from './GoogleAuthButton';
import { soundEngine } from '../../utils/soundEngine';
import {
  formatUnlockDateEditorial,
  isTreeTimeLocked,
} from '../../utils/moderationUtils';

type OwnerTab = 'pending' | 'shield' | 'gifts';

export function OwnerInboxModal() {
  const isOpen = useSolsticioStore((s) => s.isOwnerInboxOpen);
  const setOwnerInboxOpen = useSolsticioStore((s) => s.setOwnerInboxOpen);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const pendingGifts = useSolsticioStore((s) => s.pendingGifts);
  const gifts = useSolsticioStore((s) => s.gifts);
  const vipInvites = useSolsticioStore((s) => s.vipInvites);

  const approvePendingGift = useSolsticioStore((s) => s.approvePendingGift);
  const rejectPendingGift = useSolsticioStore((s) => s.rejectPendingGift);
  const deleteApprovedGift = useSolsticioStore((s) => s.deleteApprovedGift);
  const generateOneUseVipInvite = useSolsticioStore((s) => s.generateOneUseVipInvite);
  const saveTreeConfiguration = useSolsticioStore((s) => s.saveTreeConfiguration);
  const triggerPulse = useSolsticioStore((s) => s.triggerPulse);

  const [tab, setTab] = useState<OwnerTab>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [latestVipUrl, setLatestVipUrl] = useState<string | null>(null);

  // Shield quick-config state synced from activeTree
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>(activeTree.privacyMode);
  const [secretQuestion, setSecretQuestion] = useState(
    activeTree.secretQuestion ?? '¿En qué café o ciudad nos conocimos?'
  );
  const [secretAnswerPlain, setSecretAnswerPlain] = useState('');
  const [requireApproval, setRequireApproval] = useState(activeTree.requireApproval);
  const [lockUntilChristmas, setLockUntilChristmas] = useState(
    isTreeTimeLocked(activeTree.unlockAt)
  );
  const [savingShield, setSavingShield] = useState(false);

  const isOwner = Boolean(authUser && authUser.id === activeTree.ownerId);
  if (!isOwner) return null;

  const isLight = atmosphere === 'marfil';
  const panelClass = isLight
    ? 'bg-[#f8f6f0]/96 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/94 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.65)]';

  const inputClass = isLight
    ? 'bg-white/85 border-[#191917]/14 text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
    : 'bg-white/[0.04] border-white/14 text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65';

  const handleApprove = async (id: string, senderName: string) => {
    setBusyId(id);
    const res = await approvePendingGift(id);
    setBusyId(null);
    if (res.ok) {
      triggerPulse();
      void soundEngine.playGiftDropRelease();
      toast.success(`Regalo de ${senderName} colocado en tu árbol`, {
        description: 'Acaba de caer sobre el pedestal sin revelar su mensaje.',
      });
    } else {
      toast.error(res.error ?? 'No se pudo aprobar.');
    }
  };

  const handleReject = async (id: string, senderName: string) => {
    setBusyId(id);
    const res = await rejectPendingGift(id);
    setBusyId(null);
    if (res.ok) {
      toast(`Solicitud de ${senderName} descartada`);
    } else {
      toast.error(res.error ?? 'No se pudo rechazar.');
    }
  };

  const handleDeleteGift = async (id: string, senderName: string) => {
    setBusyId(id);
    const res = await deleteApprovedGift(id);
    setBusyId(null);
    if (res.ok) {
      toast(`Regalo de ${senderName} retirado del pedestal`);
    } else {
      toast.error(res.error ?? 'No se pudo eliminar.');
    }
  };

  const handleGenerateVip = async () => {
    const res = await generateOneUseVipInvite();
    if (!res.ok || !res.url) {
      toast.error(res.error ?? 'No se pudo generar la invitación VIP.');
      return;
    }
    setLatestVipUrl(res.url);
    try {
      await navigator.clipboard.writeText(res.url);
      toast.success('Invitación VIP (1 uso) copiada al portapapeles', {
        description: 'Lista para pegar en WhatsApp. Caduca automáticamente al usarse.',
      });
    } catch {
      toast.success('Invitación VIP (1 uso) generada');
    }
  };

  const handleSaveShield = async (e: FormEvent) => {
    e.preventDefault();
    setSavingShield(true);
    // Christmas Dec 25, 2026 midnight local/UTC time-capsule preset
    const unlockAt = lockUntilChristmas ? '2026-12-25T06:00:00.000Z' : null;
    const res = await saveTreeConfiguration({
      slug: activeTree.slug,
      ownerName: activeTree.ownerName,
      edition: DB_TO_EDITION[activeTree.edition] ?? 'gres',
      atmosphere,
      unlockAt,
      privacyMode,
      secretQuestion,
      secretAnswerPlain,
      requireApproval,
      createNew: false,
    });
    setSavingShield(false);

    if (res.ok) {
      setSecretAnswerPlain('');
      toast.success('Escudo anti-trolls actualizado', {
        description: lockUntilChristmas
          ? 'Cartas selladas en el servidor hasta el 25 de diciembre.'
          : 'Configuración de acceso guardada en vivo.',
      });
    } else {
      toast.error(res.error ?? 'No se pudo guardar la configuración.');
    }
  };

  const archetypeLabel = (a: string) =>
    GIFT_ARCHETYPE_META[a as keyof typeof GIFT_ARCHETYPE_META]?.cardLabel ?? 'Pieza';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="owner-inbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setOwnerInboxOpen(false)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[4px]"
        >
          <motion.div
            key="owner-inbox-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="owner-inbox-title"
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`editorial-scroll relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl border p-6 backdrop-blur-2xl sm:p-8 ${panelClass}`}
          >
            <button
              type="button"
              onClick={() => setOwnerInboxOpen(false)}
              aria-label="Cerrar panel del anfitrión"
              className="absolute top-5 right-5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#d8b777]" />
              <span className="micro-label opacity-70">
                Panel del Anfitrión · Cero Spoilers
              </span>
            </div>
            <h2
              id="owner-inbox-title"
              className="font-serif-editorial mt-1 text-3xl leading-tight sm:text-4xl"
            >
              Bandeja & Escudo de tu Árbol
            </h2>
            <p className="mt-1 text-xs opacity-65">
              Aprueba quién entra a tu árbol viendo su identidad real de Google sin leer las
              dedicatorias antes de tiempo.
            </p>

            {/* Navigation Tabs */}
            <div className="mt-5 flex flex-wrap gap-1.5 border-b border-current/10 pb-3">
              <button
                type="button"
                onClick={() => setTab('pending')}
                className={`flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  tab === 'pending'
                    ? isLight
                      ? 'bg-[#191917] text-[#f8f6f0]'
                      : 'bg-[#e8d3a6] text-[#141519]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                <span>Solicitudes</span>
                <span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {pendingGifts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('shield')}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  tab === 'shield'
                    ? isLight
                      ? 'bg-[#191917] text-[#f8f6f0]'
                      : 'bg-[#e8d3a6] text-[#141519]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Invitaciones VIP & Escudo</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('gifts')}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  tab === 'gifts'
                    ? isLight
                      ? 'bg-[#191917] text-[#f8f6f0]'
                      : 'bg-[#e8d3a6] text-[#141519]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                <span>En el árbol ({gifts.length})</span>
              </button>
            </div>

            {/* TAB 1: SPOILER-FREE APPROVAL QUEUE */}
            {tab === 'pending' && (
              <div className="mt-5 space-y-3">
                {pendingGifts.length === 0 ? (
                  <div className="rounded-2xl border border-current/10 py-10 text-center">
                    <Sparkles className="mx-auto h-5 w-5 opacity-45" />
                    <p className="font-serif-editorial mt-2 text-2xl">
                      No hay solicitudes pendientes
                    </p>
                    <p className="mt-1 text-xs opacity-60">
                      Comparte una invitación VIP por WhatsApp para recibir nuevos regalos.
                    </p>
                  </div>
                ) : (
                  pendingGifts.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        isLight
                          ? 'border-[#191917]/12 bg-white/70'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            name={item.senderName}
                            avatarUrl={item.senderAvatar}
                            sizeClass="h-10 w-10 text-xs"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold">{item.senderName}</p>
                              {item.senderEmailMasked && (
                                <span className="text-[11px] opacity-50">
                                  {item.senderEmailMasked}
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs opacity-75">
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-current/25"
                                  style={{ backgroundColor: item.bodyColor }}
                                />
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-current/25"
                                  style={{ backgroundColor: item.accentColor }}
                                />
                                <span>{archetypeLabel(item.archetype)}</span>
                              </span>
                              <span>·</span>
                              <span>
                                {WAX_SEALS[item.seal].symbol} {WAX_SEALS[item.seal].label}
                              </span>
                            </div>
                          </div>
                        </div>

                        {item.aiVerified && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                              isLight
                                ? 'border-emerald-800/20 bg-emerald-900/8 text-emerald-900'
                                : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            <span>Verificado libre de ofensas por IA</span>
                          </span>
                        )}
                      </div>

                      {/* Explicit Zero-Spoiler Assurance */}
                      <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-current/[0.04] px-3 py-2 text-[11px] opacity-70">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span>
                          Texto de la dedicatoria oculto para conservar intacta tu sorpresa.
                        </span>
                      </div>

                      <div className="mt-3.5 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleReject(item.id, item.senderName)}
                          className="cursor-pointer rounded-full border border-current/15 px-3.5 py-1.5 text-xs font-medium opacity-75 transition-opacity hover:opacity-100 disabled:opacity-40"
                        >
                          Rechazar
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleApprove(item.id, item.senderName)}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all disabled:opacity-40 ${
                            isLight
                              ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2d2c28]'
                              : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Aceptar en mi árbol</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: VIP 1-USE WHATSAPP GENERATOR & ANTI-TROLL SHIELD */}
            {tab === 'shield' && (
              <div className="mt-5 space-y-5">
                {/* 1-Use VIP WhatsApp Link Generator Box */}
                <div
                  className={`rounded-2xl border p-4 ${
                    isLight
                      ? 'border-[#191917]/14 bg-white/75'
                      : 'border-[#e8d3a6]/25 bg-[#e8d3a6]/[0.06]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="micro-label opacity-70">Pase Directo WhatsApp</span>
                      <h3 className="font-serif-editorial text-2xl">
                        Invitación VIP de un solo uso
                      </h3>
                      <p className="text-xs opacity-70">
                        Genera un enlace único para un amigo; al enviar su regalo el enlace
                        caduca automáticamente.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateVip}
                      className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium transition-all ${
                        isLight
                          ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2d2c28]'
                          : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Generar invitación VIP (1 uso)</span>
                    </button>
                  </div>

                  {latestVipUrl && (
                    <div className="mt-3.5 space-y-2 rounded-xl border border-current/12 bg-black/10 p-3">
                      <p className="truncate font-mono text-[11px] opacity-85">
                        {latestVipUrl}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(latestVipUrl);
                            toast.success('Enlace VIP copiado');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-current/20 px-3 py-1 text-[11px] font-medium hover:bg-current/10"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copiar link</span>
                        </button>

                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `Te comparto una invitación VIP (de 1 solo uso) para dejarme un regalo en mi árbol de SaveOurDate: ${latestVipUrl}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>Enviar por WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {vipInvites.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {vipInvites.slice(0, 5).map((inv) => (
                        <span
                          key={inv.id}
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                            inv.usedAt
                              ? 'border-current/10 line-through opacity-40'
                              : 'border-emerald-500/35 text-emerald-400'
                          }`}
                        >
                          {inv.token.slice(0, 12)}… · {inv.usedAt ? 'Usado' : 'Disponible'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Shield Privacy Mode & Time-Capsule Form */}
                <form onSubmit={handleSaveShield} className="space-y-4">
                  <div>
                    <label className="micro-label mb-2 block opacity-70">
                      Modo de Acceso al Árbol
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(['google_only', 'secret_question', 'vip_invite'] as PrivacyMode[]).map(
                        (mode) => {
                          const active = privacyMode === mode;
                          return (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPrivacyMode(mode)}
                              className={`cursor-pointer rounded-2xl border p-3 text-left transition-all ${
                                active
                                  ? isLight
                                    ? 'border-[#191917] bg-[#191917]/[0.06]'
                                    : 'border-[#e8d3a6] bg-[#e8d3a6]/12'
                                  : 'border-current/12 opacity-75 hover:opacity-100'
                              }`}
                            >
                              <p className="text-xs font-semibold">
                                {PRIVACY_MODE_META[mode].shortLabel}
                              </p>
                              <p className="mt-1 text-[10px] leading-snug opacity-65">
                                {PRIVACY_MODE_META[mode].description}
                              </p>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {privacyMode === 'secret_question' && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="micro-label mb-1 block opacity-70">
                          Pregunta Secreta
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={140}
                          value={secretQuestion}
                          onChange={(e) => setSecretQuestion(e.target.value)}
                          placeholder="Ej. ¿Cómo se llamaba nuestro perro?"
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputClass}`}
                        />
                      </div>
                      <div>
                        <label className="micro-label mb-1 block opacity-70">
                          Respuesta (insensible a mayúsculas/acentos)
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={secretAnswerPlain}
                          onChange={(e) => setSecretAnswerPlain(e.target.value)}
                          placeholder={
                            activeTree.secretAnswerHash
                              ? 'Ya guardada (escribe para cambiar)'
                              : 'Ej. Copito'
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputClass}`}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5 rounded-2xl border border-current/12 p-3.5">
                    <label className="flex cursor-pointer items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium">
                          Requerir mi aprobación antes de aparecer en 3D
                        </p>
                        <p className="text-[11px] opacity-60">
                          Los regalos verificados por IA pasan primero a tu bandeja sin spoiler.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={requireApproval}
                        onChange={(e) => setRequireApproval(e.target.checked)}
                        className="h-4 w-4 accent-[#d8b777]"
                      />
                    </label>

                    <div className="h-px bg-current/10" />

                    <label className="flex cursor-pointer items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium">
                          Cápsula de Navidad · Sellar mensajes hasta el 25 de diciembre
                        </p>
                        <p className="text-[11px] opacity-60">
                          {lockUntilChristmas
                            ? `Cartas bloqueadas en servidor (${formatUnlockDateEditorial(
                                '2026-12-25T06:00:00.000Z'
                              )})`
                            : 'Las cartas aprobadas pueden leerse desde hoy.'}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={lockUntilChristmas}
                        onChange={(e) => setLockUntilChristmas(e.target.checked)}
                        className="h-4 w-4 accent-[#d8b777]"
                      />
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingShield}
                      className={`cursor-pointer rounded-full px-5 py-2 text-xs font-medium transition-all disabled:opacity-45 ${
                        isLight
                          ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2d2c28]'
                          : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]'
                      }`}
                    >
                      {savingShield ? 'Guardando…' : 'Guardar configuración de escudo'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 3: 1-CLICK REMOVAL OF APPROVED GIFTS ON THE TREE */}
            {tab === 'gifts' && (
              <div className="mt-5 space-y-2.5">
                {gifts.length === 0 ? (
                  <p className="py-8 text-center text-xs opacity-60">
                    Aún no hay regalos colocados en el pedestal.
                  </p>
                ) : (
                  gifts.map((g) => (
                    <div
                      key={g.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                        isLight
                          ? 'border-[#191917]/10 bg-white/65'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          name={g.sender}
                          avatarUrl={g.senderAvatar}
                          sizeClass="h-8 w-8 text-xs"
                        />
                        <div>
                          <p className="text-xs font-semibold">
                            {g.isAnonymous ? 'Anónimo' : g.sender}
                            {g.isAnonymous && (
                              <span className="ml-1.5 text-[10px] font-normal opacity-55">
                                (anónimo)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] opacity-60">
                            {archetypeLabel(g.archetype)} · {WAX_SEALS[g.seal].symbol}{' '}
                            {WAX_SEALS[g.seal].label}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={() => handleDeleteGift(g.id, g.sender)}
                        title="Eliminar regalo del árbol en 1 clic"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
