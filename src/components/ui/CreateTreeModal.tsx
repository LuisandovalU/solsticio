import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Camera,
  Check,
  ChevronDown,
  Copy,
  Diamond,
  Flower2,
  Heart,
  Link2,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  EDITION_META,
  PRIVACY_MODE_META,
  TREE_GLAZE_PALETTE,
  type PrivacyMode,
  type TreeEdition,
  type TreeLightsMode,
  type TreeOrnamentsStyle,
  type TreeTopperType,
} from '../../types/solsticio';
import { GoogleOneTapGate, UserAvatar } from './GoogleAuthButton';
import {
  buildTreeShareUrl,
  isTreeTimeLocked,
  slugifyTreeName,
} from '../../utils/moderationUtils';
import { soundEngine } from '../../utils/soundEngine';
import {
  exportEditorialPoster,
  renderEditorialPosterFile,
} from '../../utils/posterExport';
import { InstagramIcon } from './HowItWorksModal';

const TOPPER_OPTIONS: ReadonlyArray<{
  id: TreeTopperType;
  label: string;
  Icon: typeof Star;
}> = [
  { id: 'estrella', label: 'Estrella', Icon: Star },
  { id: 'rombo', label: 'Rombo', Icon: Diamond },
  { id: 'corazon', label: 'Corazón', Icon: Heart },
  { id: 'luna', label: 'Luna', Icon: Moon },
  { id: 'flor', label: 'Flor', Icon: Flower2 },
];

const LIGHTS_OPTIONS: ReadonlyArray<{
  id: TreeLightsMode;
  label: string;
  dots: readonly string[];
}> = [
  { id: 'calidas', label: 'Cálidas', dots: ['#ffd278', '#ffe6a8', '#ffd278'] },
  { id: 'navidenas', label: 'De colores', dots: ['#ff4236', '#ffd278', '#2ce682', '#4ca6ff'] },
  { id: 'apagadas', label: 'Sin luces', dots: [] },
];

const ORNAMENT_OPTIONS: ReadonlyArray<{
  id: TreeOrnamentsStyle;
  label: string;
  swatch: string | null;
  ring?: boolean;
}> = [
  { id: 'cristal', label: 'Cristal', swatch: 'linear-gradient(135deg,#c41e28 0%,#ecc872 100%)' },
  { id: 'antiguas', label: 'Antiguas', swatch: 'linear-gradient(135deg,#f2ca74 0%,#b36239 100%)' },
  { id: 'ceramica', label: 'Cerámica', swatch: 'linear-gradient(135deg,#f2ece1 0%,#b86449 100%)' },
  { id: 'sin', label: 'Sin bolas', swatch: null, ring: true },
];

const EDITIONS: readonly TreeEdition[] = ['gres', 'cristal', 'obsidiana'];

export function CreateTreeModal() {
  const isOpen = useSolsticioStore((s) => s.isCreateTreeOpen);
  const setCreateTreeOpen = useSolsticioStore((s) => s.setCreateTreeOpen);
  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTree = useSolsticioStore((s) => s.activeTree);
  const edition = useSolsticioStore((s) => s.edition);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const glazeColor = useSolsticioStore((s) => s.glazeColor);
  const topper = useSolsticioStore((s) => s.topper);
  const lightsMode = useSolsticioStore((s) => s.lightsMode);
  const ornamentsStyle = useSolsticioStore((s) => s.ornamentsStyle);

  const setEdition = useSolsticioStore((s) => s.setEdition);
  const setGlazeColor = useSolsticioStore((s) => s.setGlazeColor);
  const setTopper = useSolsticioStore((s) => s.setTopper);
  const setLightsMode = useSolsticioStore((s) => s.setLightsMode);
  const setOrnamentsStyle = useSolsticioStore((s) => s.setOrnamentsStyle);
  const signInWithGoogle = useSolsticioStore((s) => s.signInWithGoogle);
  const saveTreeConfiguration = useSolsticioStore((s) => s.saveTreeConfiguration);

  const isEditingExistingOwnerTree = Boolean(
    authUser && authUser.id === activeTree.ownerId
  );

  const [ownerNameInput, setOwnerNameInput] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [showPrivacySection, setShowPrivacySection] = useState(false);
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>('google_only');
  const [secretQuestion, setSecretQuestion] = useState(
    '¿En qué ciudad o escuela nos conocimos?'
  );
  const [secretAnswerPlain, setSecretAnswerPlain] = useState('');
  const [requireApproval, setRequireApproval] = useState(true);
  const [sealUntilDec25, setSealUntilDec25] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Shareable Unique Link Confirmation Screen state
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPublishedSlug(null);
      setCopiedLink(false);
      return;
    }
    if (isEditingExistingOwnerTree) {
      setOwnerNameInput(activeTree.ownerName);
      setSlugInput(activeTree.slug);
      setSlugTouched(true);
      setPrivacyMode(activeTree.privacyMode);
      setSecretQuestion(
        activeTree.secretQuestion ?? '¿En qué ciudad o escuela nos conocimos?'
      );
      setRequireApproval(activeTree.requireApproval);
      setSealUntilDec25(isTreeTimeLocked(activeTree.unlockAt));
    } else if (authUser) {
      setOwnerNameInput(authUser.name);
      setSlugInput(slugifyTreeName(authUser.name));
      setSlugTouched(false);
    }
  }, [isOpen, isEditingExistingOwnerTree, activeTree, authUser]);

  const effectiveSlug = useMemo(() => {
    const raw = slugTouched
      ? slugInput
      : ownerNameInput || authUser?.name || 'mi-solsticio';
    return slugifyTreeName(raw);
  }, [slugTouched, slugInput, ownerNameInput, authUser]);

  const previewShareUrl = useMemo(() => buildTreeShareUrl(effectiveSlug), [effectiveSlug]);
  const finalShareUrl = useMemo(
    () => (publishedSlug ? buildTreeShareUrl(publishedSlug) : previewShareUrl),
    [publishedSlug, previewShareUrl]
  );

  const selectedGlazeMeta = useMemo(
    () =>
      TREE_GLAZE_PALETTE.find(
        (p) => p.baseHex.toLowerCase() === glazeColor.toLowerCase()
      ) ?? TREE_GLAZE_PALETTE[0],
    [glazeColor]
  );

  const isLight = atmosphere === 'marfil';
  const panelClass = isLight
    ? 'bg-[#f8f6f0]/94 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/92 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.65)]';

  const inputClass = isLight
    ? 'bg-white/85 border-[#191917]/14 text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
    : 'bg-white/[0.05] border-white/14 text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65';

  const primaryBtnClass = isLight
    ? 'bg-[#191917] text-[#f8f6f0] hover:bg-[#2a2925]'
    : 'bg-[#e8d3a6] text-[#141519] hover:bg-[#f2dfb7]';

  const optionCardClass = (active: boolean) =>
    `cursor-pointer rounded-2xl border transition-all ${
      active
        ? isLight
          ? 'border-[#191917] bg-[#191917] text-[#f8f6f0]'
          : 'border-[#e8d3a6] bg-[#e8d3a6] text-[#141519]'
        : isLight
          ? 'border-[#191917]/12 bg-black/[0.03] hover:bg-black/[0.06]'
          : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
    }`;

  const handleCopyUrl = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedLink(true);
      toast.success('Enlace único copiado', {
        description: urlToCopy,
      });
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      toast('Tu enlace único', { description: urlToCopy });
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) return;

    const cleanName = (ownerNameInput.trim() || authUser.name).slice(0, 80);

    setIsSaving(true);
    const res = await saveTreeConfiguration({
      slug: effectiveSlug,
      ownerName: cleanName,
      edition,
      atmosphere,
      glazeColor,
      topper,
      lightsMode,
      ornamentsStyle,
      unlockAt: sealUntilDec25 ? '2026-12-25T06:00:00.000Z' : null,
      privacyMode,
      secretQuestion,
      secretAnswerPlain,
      requireApproval,
      createNew: !isEditingExistingOwnerTree,
      keepModalOpen: true,
    });
    setIsSaving(false);

    if (res.ok && res.slug) {
      void soundEngine.playEditionPulse();
      setPublishedSlug(res.slug);
      void handleCopyUrl(buildTreeShareUrl(res.slug));
    } else {
      toast.error(res.error ?? 'No se pudo guardar tu árbol.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="create-tree-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          /* El árbol queda a la vista: hoja inferior en pantallas chicas y panel lateral en escritorio. */
          className="pointer-events-none fixed inset-0 z-40 flex items-end justify-center bg-transparent p-0 lg:items-stretch lg:justify-end lg:p-4"
        >
          <motion.div
            key="create-tree-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-tree-title"
            initial={{ opacity: 0, x: 0, y: 28 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 24, y: 16 }}
            transition={{ type: 'spring', stiffness: 330, damping: 30 }}
            className={`pointer-events-auto relative flex max-h-[min(44dvh,420px)] w-full flex-col overflow-hidden rounded-t-3xl border backdrop-blur-2xl lg:max-h-none lg:h-full lg:w-[min(400px,36vw)] lg:rounded-3xl ${panelClass}`}
          >
            {/* Header */}
            <div
              className={`flex shrink-0 items-start justify-between border-b px-5 py-4 sm:px-6 ${
                isLight ? 'border-[#191917]/10' : 'border-white/10'
              }`}
            >
              <div>
                <h2
                  id="create-tree-title"
                  className="font-serif-editorial text-3xl leading-none"
                >
                  {publishedSlug
                    ? 'Tu enlace único'
                    : isEditingExistingOwnerTree
                      ? 'Personaliza tu árbol'
                      : 'Crea tu árbol'}
                </h2>
                <p className="mt-1 text-xs opacity-65">
                  {publishedSlug
                    ? 'Compártelo con tu gente para recibir regalos en 3D.'
                    : 'Elige cómo se ve en vivo. Puedes cambiarlo cuando quieras.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateTreeOpen(false)}
                aria-label="Cerrar"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!authUser ? (
              <div className="editorial-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-6">
                <GoogleOneTapGate
                  isLight={isLight}
                  onSignIn={(role) => void signInWithGoogle(role)}
                  subtitle="Conecta tu cuenta en 1 toque para reservar tu enlace único y evitar spam anónimo."
                  showDemoGuest={false}
                />
              </div>
            ) : publishedSlug ? (
              /* STEP 2: CELEBRATORY SHAREABLE UNIQUE LINK SCREEN */
              <div className="editorial-scroll flex flex-1 flex-col justify-between overflow-y-auto px-5 py-6 sm:px-6">
                <div className="space-y-4">
                  <div
                    className={`rounded-2xl border p-4 ${
                      isLight
                        ? 'border-emerald-800/20 bg-emerald-950/[0.04]'
                        : 'border-[#e8d3a6]/30 bg-[#e8d3a6]/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <Sparkles className="h-4 w-4 text-[#d8b777]" />
                      <span>Árbol de {activeTree.ownerName} activo</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed opacity-75">
                      Cualquier amigo que abra este enlace verá tu árbol con tu esmalte,
                      remate, luces y esferas personalizadas, y podrá dejarte su regalo.
                    </p>

                    <div
                      className={`mt-3.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                        isLight
                          ? 'border-[#191917]/15 bg-white'
                          : 'border-white/14 bg-black/35'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Link2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        <span className="truncate font-mono text-xs">{finalShareUrl}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(finalShareUrl)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${primaryBtnClass}`}
                      >
                        {copiedLink ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Creé mi árbol de invierno en SaveOurDate. Entra a mi enlace para dejarme un regalo con dedicatoria: ${finalShareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-emerald-500"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Compartir mi árbol por WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={async () => {
                      const count = useSolsticioStore.getState().gifts.length;
                      try {
                        await navigator.clipboard.writeText(finalShareUrl);
                      } catch {
                        // Ignore clipboard permission errors
                      }
                      const file = await renderEditorialPosterFile({
                        atmosphere,
                        edition,
                        giftCount: count,
                      });
                      const nav = navigator as Navigator & {
                        canShare?: (data?: ShareData) => boolean;
                      };
                      if (file && nav.share && nav.canShare?.({ files: [file] })) {
                        try {
                          await nav.share({
                            files: [file],
                            title: 'SaveOurDate',
                            text: `Déjame un regalo en mi árbol de invierno: ${finalShareUrl}`,
                          });
                          return;
                        } catch {
                          // User cancelled or share sheet rejected files -> fallback to download
                        }
                      }
                      if (file) {
                        const url = URL.createObjectURL(file);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = file.name;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        setTimeout(() => URL.revokeObjectURL(url), 1500);
                      }
                      toast.success('Enlace copiado y foto lista para Instagram', {
                        description:
                          'Abre Instagram Stories, sube la foto y pega el sticker de enlace.',
                      });
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] px-5 py-3 text-xs font-semibold tracking-wide text-white transition-opacity hover:opacity-95"
                  >
                    <InstagramIcon className="h-4 w-4" />
                    <span>Compartir en Instagram Stories</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const count = useSolsticioStore.getState().gifts.length;
                      const ok = await exportEditorialPoster({
                        atmosphere,
                        edition,
                        giftCount: count,
                      });
                      if (ok) {
                        toast.success('Foto lista para tu Estado de WhatsApp', {
                          description: 'Súbela como imagen en tu Estado o Historia y pega tu enlace.',
                        });
                      }
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-current/20 px-4 py-2.5 text-xs font-medium opacity-90 transition-opacity hover:opacity-100"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Descargar foto para Estado / Historia</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPublishedSlug(null)}
                    className="w-full cursor-pointer rounded-full border border-current/15 px-4 py-2.5 text-xs font-medium opacity-80 hover:opacity-100"
                  >
                    Seguir personalizando colores o remate
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCreateTreeOpen(false)}
                  className={`mt-6 w-full cursor-pointer rounded-full py-3 text-sm font-semibold ${primaryBtnClass}`}
                >
                  Ver mi árbol en pantalla completa
                </button>
              </div>
            ) : (
              /* STEP 1: LIVE VISUAL TREE CUSTOMIZER + UNIQUE LINK GENERATOR */
              <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
                <div className="editorial-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
                  {/* Nombre + Vista previa en vivo del enlace único */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="tree-owner-name" className="text-xs font-medium opacity-75">
                        Tu nombre
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] opacity-60">
                        <UserAvatar
                          name={authUser.name}
                          avatarUrl={authUser.avatarUrl}
                          sizeClass="h-4 w-4 text-[8px]"
                        />
                        <span>Verificado</span>
                      </div>
                    </div>
                    <input
                      id="tree-owner-name"
                      type="text"
                      required
                      maxLength={60}
                      value={ownerNameInput}
                      onChange={(e) => setOwnerNameInput(e.target.value)}
                      placeholder="Ej. Luis Sandoval"
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${inputClass}`}
                    />

                    {/* Live Unique Link Preview & Custom Slug */}
                    <div
                      className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] ${
                        isLight
                          ? 'border-[#191917]/10 bg-black/[0.025]'
                          : 'border-white/10 bg-white/[0.03]'
                      }`}
                    >
                      <span className="shrink-0 opacity-55">Tu link único:</span>
                      <div className="flex min-w-0 flex-1 items-center justify-end gap-0.5 font-mono">
                        <span className="truncate opacity-50">/t/</span>
                        <input
                          type="text"
                          maxLength={32}
                          aria-label="Identificador de tu enlace único"
                          value={slugTouched ? slugInput : effectiveSlug}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setSlugInput(e.target.value);
                          }}
                          className="w-28 bg-transparent font-semibold outline-none focus:underline"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(previewShareUrl)}
                        title="Copiar vista previa del enlace"
                        className="cursor-pointer opacity-60 hover:opacity-100"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Material + Esmalte (9 colores en vivo) */}
                  <div>
                    <div className="mb-2 flex items-baseline justify-between">
                      <span className="text-xs font-medium opacity-75">
                        Esmalte{' '}
                        <strong className="ml-1 font-semibold opacity-100">
                          {edition === 'obsidiana'
                            ? 'Obsidiana 24k'
                            : selectedGlazeMeta.name}
                        </strong>
                      </span>
                      <div className="flex gap-1">
                        {EDITIONS.map((ed) => (
                          <button
                            key={ed}
                            type="button"
                            onClick={() => {
                              setEdition(ed);
                              void soundEngine.playEditionPulse();
                            }}
                            className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-medium transition-all ${
                              edition === ed
                                ? isLight
                                  ? 'border-[#191917] bg-[#191917] text-[#f8f6f0]'
                                  : 'border-[#e8d3a6] bg-[#e8d3a6] text-[#141519]'
                                : 'border-current/15 opacity-65 hover:opacity-100'
                            }`}
                          >
                            {EDITION_META[ed].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {TREE_GLAZE_PALETTE.map((swatch) => {
                        const selected =
                          glazeColor.toLowerCase() === swatch.baseHex.toLowerCase() &&
                          edition !== 'obsidiana';
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatch.name}
                            aria-label={swatch.name}
                            onClick={() => {
                              if (edition === 'obsidiana') setEdition('gres');
                              setGlazeColor(swatch.baseHex);
                            }}
                            style={{
                              background: `linear-gradient(135deg, ${swatch.topHex} 0%, ${swatch.baseHex} 100%)`,
                            }}
                            className={`h-8 w-8 cursor-pointer rounded-full border transition-transform ${
                              selected
                                ? 'scale-110 border-current ring-2 ring-current/40'
                                : 'border-black/25 hover:scale-105'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Remate superior (5 esculturas en cristal refractivo) */}
                  <div>
                    <p className="mb-2 text-xs font-medium opacity-75">
                      Remate{' '}
                      <strong className="ml-1 font-semibold opacity-100">
                        {TOPPER_OPTIONS.find((t) => t.id === topper)?.label}
                      </strong>
                    </p>
                    <div className="grid grid-cols-5 gap-1.5">
                      {TOPPER_OPTIONS.map(({ id, label, Icon }) => {
                        const active = topper === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setTopper(id)}
                            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 ${optionCardClass(
                              active
                            )}`}
                          >
                            <Icon className="h-4 w-4" strokeWidth={1.7} />
                            <span className="text-[10.5px] font-medium">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Luces (Cálidas / De colores / Sin luces) */}
                  <div>
                    <p className="mb-2 text-xs font-medium opacity-75">
                      Luces{' '}
                      <strong className="ml-1 font-semibold opacity-100">
                        {LIGHTS_OPTIONS.find((l) => l.id === lightsMode)?.label}
                      </strong>
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {LIGHTS_OPTIONS.map((opt) => {
                        const active = lightsMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setLightsMode(opt.id)}
                            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 ${optionCardClass(
                              active
                            )}`}
                          >
                            <div className="flex h-4 items-center gap-1">
                              {opt.dots.length > 0 ? (
                                opt.dots.map((hex, i) => (
                                  <span
                                    key={i}
                                    style={{ backgroundColor: hex }}
                                    className="h-2 w-2 rounded-full shadow-[0_0_6px_currentColor]"
                                  />
                                ))
                              ) : (
                                <span className="flex gap-1 opacity-45">
                                  <span className="h-2 w-2 rounded-full border border-current" />
                                  <span className="h-2 w-2 rounded-full border border-current" />
                                  <span className="h-2 w-2 rounded-full border border-current" />
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-medium">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Esferas / Bolas (Cristal / Antiguas / Cerámica / Sin bolas) */}
                  <div>
                    <p className="mb-2 text-xs font-medium opacity-75">
                      Esferas{' '}
                      <strong className="ml-1 font-semibold opacity-100">
                        {ORNAMENT_OPTIONS.find((o) => o.id === ornamentsStyle)?.label}
                      </strong>
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {ORNAMENT_OPTIONS.map((opt) => {
                        const active = ornamentsStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setOrnamentsStyle(opt.id)}
                            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 ${optionCardClass(
                              active
                            )}`}
                          >
                            {opt.swatch ? (
                              <span
                                style={{ background: opt.swatch }}
                                className="h-4 w-4 rounded-full border border-black/20"
                              />
                            ) : (
                              <span className="h-4 w-4 rounded-full border border-dashed border-current opacity-60" />
                            )}
                            <span className="text-[10.5px] font-medium">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Escudo de Privacidad y Cápsula del 25 de dic (plegable y limpio) */}
                  <div className="rounded-2xl border border-current/12">
                    <button
                      type="button"
                      onClick={() => setShowPrivacySection((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#d8b777]" />
                        <span>
                          Privacidad y fecha de apertura ({PRIVACY_MODE_META[privacyMode].shortLabel})
                        </span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 opacity-60 transition-transform ${
                          showPrivacySection ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showPrivacySection && (
                      <div className="space-y-3 border-t border-current/10 px-3.5 py-3">
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            ['google_only', 'secret_question', 'vip_invite'] as PrivacyMode[]
                          ).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPrivacyMode(mode)}
                              className={`cursor-pointer rounded-xl border px-2 py-2 text-center text-[11px] font-medium ${
                                privacyMode === mode
                                  ? isLight
                                    ? 'border-[#191917] bg-[#191917]/[0.07]'
                                    : 'border-[#e8d3a6] bg-[#e8d3a6]/14'
                                  : 'border-current/12 opacity-70'
                              }`}
                            >
                              {PRIVACY_MODE_META[mode].shortLabel}
                            </button>
                          ))}
                        </div>

                        {privacyMode === 'secret_question' && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              required
                              value={secretQuestion}
                              onChange={(e) => setSecretQuestion(e.target.value)}
                              placeholder="Pregunta secreta para tus amigos"
                              className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputClass}`}
                            />
                            <input
                              type="text"
                              required={!isEditingExistingOwnerTree}
                              value={secretAnswerPlain}
                              onChange={(e) => setSecretAnswerPlain(e.target.value)}
                              placeholder="Respuesta secreta"
                              className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputClass}`}
                            />
                          </div>
                        )}

                        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                          <span>Aprobar regalos antes de mostrarlos</span>
                          <input
                            type="checkbox"
                            checked={requireApproval}
                            onChange={(e) => setRequireApproval(e.target.checked)}
                            className="h-4 w-4 accent-[#d8b777]"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                          <span>Sellar cartas hasta el 25 de diciembre</span>
                          <input
                            type="checkbox"
                            checked={sealUntilDec25}
                            onChange={(e) => setSealUntilDec25(e.target.checked)}
                            className="h-4 w-4 accent-[#d8b777]"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer fijo */}
                <div
                  className={`shrink-0 border-t px-5 py-3.5 sm:px-6 ${
                    isLight
                      ? 'border-[#191917]/10 bg-[#f8f6f0]'
                      : 'border-white/10 bg-[#121620]'
                  }`}
                >
                  <button
                    type="submit"
                    disabled={isSaving}
                    className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold transition-all disabled:opacity-45 ${primaryBtnClass}`}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {isSaving
                        ? 'Guardando…'
                        : isEditingExistingOwnerTree
                          ? 'Guardar y ver mi enlace único'
                          : 'Crear mi árbol y obtener enlace'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
