import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  PRIVACY_MODE_META,
  type PrivacyMode,
} from '../../types/solsticio';
import { GoogleOneTapGate, UserAvatar } from './GoogleAuthButton';
import { slugifyTreeName } from '../../utils/moderationUtils';

export function CreateTreeModal() {
  const isOpen = useSolsticioStore((s) => s.isCreateTreeOpen);
  const setCreateTreeOpen = useSolsticioStore((s) => s.setCreateTreeOpen);
  const authUser = useSolsticioStore((s) => s.authUser);
  const edition = useSolsticioStore((s) => s.edition);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const signInWithGoogle = useSolsticioStore((s) => s.signInWithGoogle);
  const saveTreeConfiguration = useSolsticioStore((s) => s.saveTreeConfiguration);

  const [slugInput, setSlugInput] = useState('');
  const [privacyMode, setPrivacyMode] = useState<PrivacyMode>('google_only');
  const [secretQuestion, setSecretQuestion] = useState(
    '¿En qué ciudad o escuela nos conocimos?'
  );
  const [secretAnswerPlain, setSecretAnswerPlain] = useState('');
  const [requireApproval, setRequireApproval] = useState(true);
  const [sealUntilDec25, setSealUntilDec25] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const isLight = atmosphere === 'marfil';
  const panelClass = isLight
    ? 'bg-[#f8f6f0]/96 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/94 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.65)]';

  const inputClass = isLight
    ? 'bg-white/85 border-[#191917]/14 text-[#191917] placeholder:text-[#8a867e] focus:border-[#191917]/45'
    : 'bg-white/[0.04] border-white/14 text-[#f3efe7] placeholder:text-white/35 focus:border-[#e8d3a6]/65';

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) return;

    setIsSaving(true);
    const res = await saveTreeConfiguration({
      slug: slugInput.trim() || slugifyTreeName(authUser.name),
      ownerName: authUser.name,
      edition,
      atmosphere,
      unlockAt: sealUntilDec25 ? '2026-12-25T06:00:00.000Z' : null,
      privacyMode,
      secretQuestion,
      secretAnswerPlain,
      requireApproval,
      createNew: true,
    });
    setIsSaving(false);

    if (res.ok) {
      toast.success(`Tu árbol "${res.slug}" está listo`, {
        description: 'Comparte el enlace o genera invitaciones VIP desde tu Bandeja.',
      });
    } else {
      toast.error(res.error ?? 'No se pudo crear el árbol.');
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
          onClick={() => setCreateTreeOpen(false)}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[4px]"
        >
          <motion.div
            key="create-tree-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-tree-title"
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ type: 'spring', stiffness: 330, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className={`editorial-scroll relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-6 backdrop-blur-2xl sm:p-8 ${panelClass}`}
          >
            <button
              type="button"
              onClick={() => setCreateTreeOpen(false)}
              aria-label="Cerrar"
              className="absolute top-5 right-5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="micro-label opacity-65">Instalación Personal</span>
            <h2
              id="create-tree-title"
              className="font-serif-editorial mt-1 text-3xl leading-tight sm:text-4xl"
            >
              Crear mi árbol de Solsticio
            </h2>
            <p className="mt-1 text-xs opacity-65">
              Comparte tu enlace. Tu gente deja un regalo con un mensaje y las cartas se
              abren el 25 de diciembre.
            </p>

            {!authUser ? (
              <div className="mt-6">
                <GoogleOneTapGate
                  isLight={isLight}
                  onSignIn={(role) => void signInWithGoogle(role)}
                  subtitle="Inicia sesión con Google en 1 toque para vincular tu árbol a tu identidad y moderar quién entra."
                  showDemoGuest={false}
                />
              </div>
            ) : (
              <form onSubmit={handleCreate} className="mt-5 space-y-4">
                <div className="flex items-center gap-3 rounded-2xl border border-current/10 px-3.5 py-2.5">
                  <UserAvatar name={authUser.name} avatarUrl={authUser.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{authUser.name}</p>
                    <p className="text-[11px] opacity-55">Anfitrión verificado con Google</p>
                  </div>
                </div>

                <div>
                  <label className="micro-label mb-1.5 block opacity-70">
                    Enlace único de tu árbol (`?tree=...`)
                  </label>
                  <input
                    type="text"
                    maxLength={36}
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder={slugifyTreeName(authUser.name)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${inputClass}`}
                  />
                </div>

                <div>
                  <label className="micro-label mb-1.5 block opacity-70">
                    Escudo de Privacidad
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(['google_only', 'secret_question', 'vip_invite'] as PrivacyMode[]).map(
                      (mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPrivacyMode(mode)}
                          className={`cursor-pointer rounded-xl border p-2.5 text-left transition-all ${
                            privacyMode === mode
                              ? isLight
                                ? 'border-[#191917] bg-[#191917]/[0.06]'
                                : 'border-[#e8d3a6] bg-[#e8d3a6]/12'
                              : 'border-current/12 opacity-75'
                          }`}
                        >
                          <p className="text-xs font-semibold">
                            {PRIVACY_MODE_META[mode].shortLabel}
                          </p>
                          <p className="mt-0.5 text-[10px] leading-tight opacity-65">
                            {PRIVACY_MODE_META[mode].description}
                          </p>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {privacyMode === 'secret_question' && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      required
                      value={secretQuestion}
                      onChange={(e) => setSecretQuestion(e.target.value)}
                      placeholder="Pregunta secreta para tus amigos"
                      className={`w-full rounded-xl border px-3.5 py-2 text-xs outline-none ${inputClass}`}
                    />
                    <input
                      type="text"
                      required
                      value={secretAnswerPlain}
                      onChange={(e) => setSecretAnswerPlain(e.target.value)}
                      placeholder="Respuesta secreta"
                      className={`w-full rounded-xl border px-3.5 py-2 text-xs outline-none ${inputClass}`}
                    />
                  </div>
                )}

                <div className="space-y-2 rounded-2xl border border-current/12 p-3.5">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-xs">Aprobar regalos sin spoiler antes de mostrarlos</span>
                    <input
                      type="checkbox"
                      checked={requireApproval}
                      onChange={(e) => setRequireApproval(e.target.checked)}
                      className="h-4 w-4 accent-[#d8b777]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span className="text-xs">Sellar dedicatorias hasta el 25 de diciembre</span>
                    <input
                      type="checkbox"
                      checked={sealUntilDec25}
                      onChange={(e) => setSealUntilDec25(e.target.checked)}
                      className="h-4 w-4 accent-[#d8b777]"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCreateTreeOpen(false)}
                    className="cursor-pointer rounded-full px-4 py-2 text-xs opacity-70 hover:opacity-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition-all disabled:opacity-45 ${
                      isLight
                        ? 'bg-[#191917] text-[#f8f6f0]'
                        : 'bg-[#e8d3a6] text-[#141519]'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{isSaving ? 'Creando…' : 'Inaugurar mi árbol'}</span>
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
