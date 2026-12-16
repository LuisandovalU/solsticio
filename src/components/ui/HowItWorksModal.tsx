import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ExternalLink, X } from 'lucide-react';
import { useSolsticioStore } from '../../store/useSolsticioStore';

export const CREATOR_CREDITS = {
  name: 'Luis Sandoval',
  instagramHandle: 'luisandoual',
  instagramUrl: 'https://instagram.com/luisandoual',
} as const;

type FaqCategory = 'todo' | 'regalos' | 'arbol' | 'seguridad';

const FAQ_CATEGORIES: ReadonlyArray<{ id: FaqCategory; label: string }> = [
  { id: 'todo', label: 'Todo' },
  { id: 'regalos', label: 'Regalos' },
  { id: 'arbol', label: 'Mi árbol' },
  { id: 'seguridad', label: 'Seguridad' },
];

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'todo'>;
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'que-es',
    category: 'arbol',
    question: '¿Qué es SaveOurDate?',
    answer:
      'Una escultura de invierno en 3D para que tus amigos y tu familia te dejen regalos físicos con una dedicatoria dentro. Puedes sellar las cartas para abrirlas juntos el 25 de diciembre.',
  },
  {
    id: 'como-recibir',
    category: 'arbol',
    question: '¿Cómo hago para que me dejen regalos?',
    answer:
      'Toca «Crear mi árbol» (o «Personalizar»), elige el esmalte, remate de cristal, luces y esferas en vivo, y comparte tu enlace único (/t/tu-nombre) en WhatsApp o Instagram Stories.',
  },
  {
    id: 'quien-lee',
    category: 'seguridad',
    question: '¿Quién puede leer los mensajes?',
    answer:
      'Si activas la cápsula del 25 de diciembre, el servidor bloquea el contenido de las cartas hasta esa fecha (nadie puede leerlas antes, ni siquiera inspeccionando la red). Si prefieres abrirlas desde hoy, puedes desactivar el sello en cualquier momento.',
  },
  {
    id: 'cuando-abren',
    category: 'regalos',
    question: '¿Cuándo se abren los regalos?',
    answer:
      'Por defecto permanecen sellados hasta el 25 de diciembre. Al tocar cualquier pieza sobre el pedestal de terrazo la cámara vuela hacia ella; cuando llega la fecha, la tapa se levanta revelando la carta.',
  },
  {
    id: 'volver-entrar',
    category: 'arbol',
    question: '¿Cómo vuelvo a entrar a mi árbol? ¿Y si olvido un código?',
    answer:
      'Aquí no existen códigos fáciles de perder. Tu árbol queda vinculado a tu cuenta real de Google en 1 toque: basta iniciar sesión con Google desde cualquier celular o computadora para administrar tu árbol.',
  },
  {
    id: 'anti-trolls',
    category: 'seguridad',
    question: '¿Cómo se evitan mensajes anónimos o trolls?',
    answer:
      'Nadie puede dejar regalos anónimos. Todos entran con Google, la IA filtra ofensas automáticamente y tú cuentas con Bandeja de Aprobación sin spoiler (ves foto y nombre real antes de aceptarlo, sin arruinar el mensaje), Pregunta Secreta o pases VIP de 1 uso.',
  },
  {
    id: 'cuantos-caben',
    category: 'regalos',
    question: '¿Cuántos regalos caben bajo el árbol?',
    answer:
      'Cada regalo tiene física real: cae desde lo alto, rebota, suena y se acomoda sobre el pedestal de terrazo. Puedes recorrer todas las piezas usando las flechas ← / → dentro de cada tarjeta.',
  },
  {
    id: 'borrar-regalo',
    category: 'regalos',
    question: '¿Puedo retirar un regalo de mi árbol?',
    answer:
      'Sí. Como anfitrión de tu árbol, abre el botón «Bandeja» en la barra superior para aceptar o descartar solicitudes pendientes y eliminar cualquier regalo colocado en 1 clic.',
  },
  {
    id: 'costo',
    category: 'arbol',
    question: '¿Cuesta algo crear mi árbol?',
    answer:
      'Es totalmente gratuito: puedes personalizar tu árbol en vivo, descargar tu postal editorial 4:5 para historias y recibir regalos de tu gente sin costo.',
  },
];

export function InstagramIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function HowItWorksModal() {
  const isOpen = useSolsticioStore((s) => s.isHowItWorksOpen);
  const setHowItWorksOpen = useSolsticioStore((s) => s.setHowItWorksOpen);
  const atmosphere = useSolsticioStore((s) => s.atmosphere);

  const [category, setCategory] = useState<FaqCategory>('todo');
  const [openId, setOpenId] = useState<string | null>('que-es');

  const isLight = atmosphere === 'marfil';

  const filteredItems = useMemo(
    () =>
      category === 'todo'
        ? FAQ_ITEMS
        : FAQ_ITEMS.filter((item) => item.category === category),
    [category]
  );

  const panelClass = isLight
    ? 'bg-[#f6f4ee]/97 text-[#191917] border-[#191917]/12 shadow-[0_24px_70px_rgba(20,19,16,0.18)]'
    : 'bg-[#121620]/95 text-[#f3efe7] border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.68)]';

  const activePillClass = isLight
    ? 'bg-[#191917] text-[#f8f6f0]'
    : 'bg-[#e8d3a6] text-[#141519]';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="how-it-works-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setHowItWorksOpen(false)}
          className="fixed inset-x-0 bottom-0 top-[calc(13.25rem+env(safe-area-inset-top))] z-40 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[5px] sm:inset-0 sm:items-center sm:p-4"
        >
          <motion.div
            key="how-it-works-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-it-works-title"
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border backdrop-blur-2xl sm:max-h-[85dvh] sm:rounded-3xl ${panelClass}`}
          >
            {/* Mobile pull handle + Fixed Header */}
            <div
              className={`shrink-0 border-b px-5 pt-3.5 pb-3.5 sm:px-6 sm:pt-5 ${
                isLight ? 'border-[#191917]/10' : 'border-white/10'
              }`}
            >
              <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-current/15 sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="how-it-works-title"
                    className="font-serif-editorial text-3xl leading-none sm:text-[34px]"
                  >
                    Cómo funciona
                  </h2>
                  <p className="mt-1 text-xs opacity-60">
                    Todo lo que necesitas saber sobre tu árbol en SaveOurDate.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHowItWorksOpen(false)}
                  aria-label="Cerrar ventana"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Category Filter Pills */}
              <div
                role="tablist"
                aria-label="Categorías de ayuda"
                className="mt-3.5 flex flex-wrap gap-1.5"
              >
                {FAQ_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setCategory(cat.id);
                        const first =
                          cat.id === 'todo'
                            ? FAQ_ITEMS[0]
                            : FAQ_ITEMS.find((i) => i.category === cat.id);
                        setOpenId(first?.id ?? null);
                      }}
                      className={`relative cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-transparent'
                          : isLight
                            ? 'border-[#191917]/14 opacity-75 hover:opacity-100'
                            : 'border-white/14 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="faq-category-pill"
                          transition={{ type: 'spring', stiffness: 390, damping: 30 }}
                          className={`absolute inset-0 rounded-full ${activePillClass}`}
                        />
                      )}
                      <span
                        className={`relative z-10 ${
                          active
                            ? isLight
                              ? 'text-[#f8f6f0]'
                              : 'text-[#141519]'
                            : ''
                        }`}
                      >
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accordion FAQ List */}
            <div className="editorial-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              <div
                className={`divide-y ${
                  isLight ? 'divide-[#191917]/10' : 'divide-white/10'
                }`}
              >
                {filteredItems.map((item) => {
                  const expanded = openId === item.id;
                  return (
                    <div key={item.id} className="py-3.5">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenId(expanded ? null : item.id)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
                      >
                        <span className="text-[13.5px] font-semibold leading-snug">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 opacity-55 transition-transform duration-200 ${
                            expanded ? 'rotate-180 opacity-90' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {expanded && (
                          <motion.div
                            key="content"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.22, ease: 'easeOut' }}
                            className="overflow-hidden"
                          >
                            <p className="pt-2 pr-5 text-xs leading-relaxed opacity-75">
                              {item.answer}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              {/* Author & Social Signature Block */}
              <div
                className={`mt-3 mb-3 rounded-2xl border px-4 py-4 text-center ${
                  isLight
                    ? 'border-[#191917]/10 bg-black/[0.025]'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <p className="text-xs opacity-65">¿Tienes alguna duda o comentario?</p>
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={CREATOR_CREDITS.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                      isLight
                        ? 'border-[#191917]/15 bg-white hover:bg-[#191917] hover:text-[#f8f6f0]'
                        : 'border-white/15 bg-white/[0.05] hover:border-[#e8d3a6]/50 hover:bg-[#e8d3a6] hover:text-[#141519]'
                    }`}
                  >
                    <InstagramIcon className="h-3.5 w-3.5" />
                    <span>@{CREATOR_CREDITS.instagramHandle}</span>
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2 text-[11px] opacity-60">
                  <span>Desarrollado por {CREATOR_CREDITS.name}</span>
                  <span>·</span>
                  <a
                    href={CREATOR_CREDITS.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram de ${CREATOR_CREDITS.name}`}
                    className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline hover:opacity-100"
                  >
                    <InstagramIcon className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
