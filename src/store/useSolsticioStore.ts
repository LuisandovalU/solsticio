import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DB_TO_EDITION,
  EDITION_TO_DB,
  TREE_GLAZE_PALETTE,
  type AtmosphereMode,
  type AuthUserProfile,
  type DbTreeEdition,
  type BowStyle,
  type GiftArchetype,
  type GiftCharm,
  type GiftItem,
  type GiftPattern,
  type RibbonStyle,
  type PendingGiftItem,
  type PrivacyMode,
  type TreeEdition,
  type TreeLightsMode,
  type TreeOrnamentsStyle,
  type TreeRecord,
  type TreeTopperType,
  type VipInviteRecord,
  type WaxSealId,
} from '../types/solsticio';
import { computeGiftDropSpawn } from '../utils/treeMath';
import { isSupabaseConfigured, maskEmailAddress, supabase } from '../lib/supabase';
import {
  buildTreeShareUrl,
  generateVipToken,
  hashSecretAnswerSha256,
  isTreeTimeLocked,
  normalizeSecretAnswer,
  sanitizeGiftMessage,
  slugifyTreeName,
} from '../utils/moderationUtils';
import { giftLookOf } from '../utils/giftLook';
import {
  formatAuthErrorMessage,
  getInAppBrowserName,
  getPublicSiteOrigin,
  isInAppBrowser,
  resolveAuthRedirectUrl,
  type AuthActionResult,
  type AuthIntent,
} from '../features/auth/authRedirect';

export const DEMO_OWNER_PROFILE: AuthUserProfile = {
  id: 'demo-owner-01',
  name: 'Anfitrión Solsticio',
  email: 'anfitrion@gmail.com',
  emailMasked: 'an***@gmail.com',
  avatarUrl: null,
  isDemo: true,
};

export const DEMO_GUEST_PROFILE: AuthUserProfile = {
  id: 'demo-guest-02',
  name: 'Diego Santamaría',
  email: 'diego.santa@gmail.com',
  emailMasked: 'di***@gmail.com',
  avatarUrl: null,
  isDemo: true,
};

const DEFAULT_DEMO_TREE: TreeRecord = {
  id: 'demo-tree-invierno-2026',
  slug: 'invierno-2026',
  ownerId: DEMO_OWNER_PROFILE.id,
  ownerName: DEMO_OWNER_PROFILE.name,
  edition: 'ceramic',
  atmosphere: 'solsticio',
  unlockAt: null,
  privacyMode: 'google_only',
  secretQuestion: null,
  secretAnswerHash: null,
  requireApproval: true,
  createdAt: '2026-12-15T18:00:00.000Z',
};

const INITIAL_DEMO_PENDING: PendingGiftItem[] = [
  {
    id: 'demo-pending-valeria',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'demo-friend-valeria',
    senderName: 'Valeria Mendoza',
    senderAvatar: null,
    senderEmailMasked: 'va***@gmail.com',
    archetype: 'orb',
    seal: 'deseo',
    bodyColor: '#435d4f',
    accentColor: '#d8b777',
    aiVerified: true,
    spawnX: -1.52,
    spawnZ: 0.44,
    rotationY: 0.72,
    createdAt: '2026-12-15T22:15:00.000Z',
    _demoSealedMessage:
      'Que este solsticio encienda todo lo hermoso que sembraste durante el año. ¡Nos vemos el 25!',
  },
];

const INITIAL_CURATED_GIFTS: GiftItem[] = [
  {
    id: 'curated-01',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'curated-user-1',
    archetype: 'atelier',
    sender: 'Clara & Mateo',
    senderEmailMasked: 'cl***@gmail.com',
    aiVerified: true,
    status: 'approved',
    message:
      'Que este invierno nos encuentre alrededor de la mesa larga, sin prisa y con la luz encendida hasta tarde.',
    seal: 'carino',
    bodyColor: '#efeae0',
    accentColor: '#d8b777',
    createdAt: '2026-12-15T18:20:00.000Z',
    spawnPosition: [1.32, 0.28, 0.94],
    spawnRotation: [0, 0.42, 0],
  },
  {
    id: 'curated-02',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'curated-user-2',
    archetype: 'orb',
    sender: 'Elena V.',
    senderEmailMasked: 'el***@gmail.com',
    aiVerified: true,
    status: 'approved',
    message:
      'Guardo dentro de este cristal la nieve silenciosa de enero y la promesa de volvernos a abrazar pronto.',
    seal: 'nostalgia',
    bodyColor: '#435d4f',
    accentColor: '#d8b777',
    createdAt: '2026-12-15T19:05:00.000Z',
    spawnPosition: [-1.18, 0.28, 1.08],
    spawnRotation: [0, -0.65, 0],
  },
  {
    id: 'curated-03',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'curated-user-3',
    archetype: 'hatbox',
    sender: 'Julián',
    senderEmailMasked: 'ju***@gmail.com',
    aiVerified: true,
    status: 'approved',
    message:
      'Gracias por sostener los días difíciles con tanta calma. Tu presencia fue el verdadero refugio de este año.',
    seal: 'gratitud',
    bodyColor: '#5f2329',
    accentColor: '#f4efe4',
    createdAt: '2026-12-15T20:10:00.000Z',
    spawnPosition: [-1.46, 0.3, -0.72],
    spawnRotation: [0, 1.15, 0],
  },
  {
    id: 'curated-04',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'curated-user-4',
    archetype: 'atelier',
    sender: 'Sofía Mistral',
    senderEmailMasked: 'so***@gmail.com',
    aiVerified: true,
    status: 'approved',
    message:
      'Por los proyectos que soñamos en voz baja y que el próximo solsticio verá florecer con fuerza propia.',
    seal: 'deseo',
    bodyColor: '#2e3c49',
    accentColor: '#b86f49',
    createdAt: '2026-12-15T21:00:00.000Z',
    spawnPosition: [1.54, 0.28, -0.82],
    spawnRotation: [0, -0.88, 0],
  },
  {
    id: 'curated-05',
    treeId: DEFAULT_DEMO_TREE.id,
    senderUserId: 'curated-user-5',
    archetype: 'orb',
    sender: 'Abuela Carmen',
    senderEmailMasked: 'ca***@gmail.com',
    aiVerified: true,
    status: 'approved',
    message:
      'Dondequiera que estén esta noche, cierren los ojos un instante: nuestra casa siempre tiene una vela encendida.',
    seal: 'carino',
    bodyColor: '#a5543e',
    accentColor: '#d8b777',
    createdAt: '2026-12-15T21:45:00.000Z',
    spawnPosition: [0.18, 0.28, 1.62],
    spawnRotation: [0, 0.12, 0],
  },
];

const SECRET_SHOWER_OFFERINGS: Array<{
  archetype: GiftArchetype;
  sender: string;
  message: string;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
}> = [
  {
    archetype: 'orb',
    sender: 'Constelación Norte',
    message: 'Una chispa de aurora guardada en cristal para las noches más largas del año.',
    seal: 'deseo',
    bodyColor: '#2e3c49',
    accentColor: '#d8b777',
  },
  {
    archetype: 'atelier',
    sender: 'Taller de Invierno',
    message: 'Que nunca falten el pan tibio, la risa espontánea ni las cartas escritas a mano.',
    seal: 'gratitud',
    bodyColor: '#efeae0',
    accentColor: '#8c2d32',
  },
  {
    archetype: 'hatbox',
    sender: 'Casa de Nieve',
    message: 'Por los reencuentros que llegan sin avisar y convierten diciembre en hogar.',
    seal: 'carino',
    bodyColor: '#435d4f',
    accentColor: '#f4efe4',
  },
  {
    archetype: 'orb',
    sender: 'Estrella Polar',
    message: 'Un pequeño faro de luz cálida para guiar cada paso del nuevo ciclo.',
    seal: 'deseo',
    bodyColor: '#a5543e',
    accentColor: '#d8b777',
  },
];

export interface SubmitGiftInput {
  archetype: GiftArchetype;
  message: string;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
  pattern?: GiftPattern;
  ribbonStyle?: RibbonStyle;
  bowStyle?: BowStyle;
  charm?: GiftCharm;
  secretAnswer?: string;
  vipToken?: string;
  /** When true, the sender identity stays hidden in the public UI (auth/anti-spam unchanged). */
  isAnonymous?: boolean;
}

export interface SubmitGiftResult {
  ok: boolean;
  status?: 'approved' | 'pending';
  error?: string;
}

export interface TreeConfigInput {
  slug?: string;
  ownerName?: string;
  edition: TreeEdition;
  atmosphere: AtmosphereMode;
  glazeColor?: string;
  topper?: TreeTopperType;
  lightsMode?: TreeLightsMode;
  ornamentsStyle?: TreeOrnamentsStyle;
  unlockAt: string | null;
  privacyMode: PrivacyMode;
  secretQuestion?: string;
  secretAnswerPlain?: string;
  requireApproval: boolean;
  createNew?: boolean;
  keepModalOpen?: boolean;
}

interface SolsticioState {
  atmosphere: AtmosphereMode;
  edition: TreeEdition;
  glazeColor: string;
  topper: TreeTopperType;
  lightsMode: TreeLightsMode;
  ornamentsStyle: TreeOrnamentsStyle;
  snowEnabled: boolean;
  ambientMusicEnabled: boolean;
  muted: boolean;

  authUser: AuthUserProfile | null;
  activeTree: TreeRecord;
  isLoadingTree: boolean;

  gifts: GiftItem[];
  /** Hidden local vault for Demo Mode time-capsule messages so `gift.message` stays strictly null while locked */
  demoVaultMessages: Record<string, string>;
  pendingGifts: PendingGiftItem[];
  vipInvites: VipInviteRecord[];
  urlVipToken: string | null;

  selectedGiftId: string | null;
  hoveredGiftId: string | null;
  isLeaveGiftOpen: boolean;
  isOwnerInboxOpen: boolean;
  isCreateTreeOpen: boolean;
  isHowItWorksOpen: boolean;

  shakeTimestamp: number;
  pulseTimestamp: number;
  introComplete: boolean;

  setAtmosphere: (mode: AtmosphereMode) => void;
  setEdition: (edition: TreeEdition) => void;
  setGlazeColor: (hex: string) => void;
  setTopper: (topper: TreeTopperType) => void;
  setLightsMode: (mode: TreeLightsMode) => void;
  setOrnamentsStyle: (style: TreeOrnamentsStyle) => void;
  toggleLightsMode: () => void;
  toggleSnow: () => void;
  setAmbientMusicEnabled: (enabled: boolean) => void;
  toggleMuted: () => void;
  setIntroComplete: (complete: boolean) => void;

  setAuthUser: (user: AuthUserProfile | null) => void;
  signInWithGoogle: (
    demoRole?: 'owner' | 'guest',
    intent?: AuthIntent
  ) => Promise<AuthActionResult>;
  signInWithEmail: (email: string, intent?: AuthIntent) => Promise<AuthActionResult>;
  switchDemoIdentity: (role: 'owner' | 'guest') => void;
  signOut: () => Promise<void>;

  setActiveTreeFromBackend: (
    tree: TreeRecord,
    approvedGifts: GiftItem[],
    pendingGifts?: PendingGiftItem[],
    invites?: VipInviteRecord[]
  ) => void;
  setIsLoadingTree: (loading: boolean) => void;
  setUrlVipToken: (token: string | null) => void;

  selectGift: (id: string | null) => void;
  setHoveredGift: (id: string | null) => void;
  navigateGift: (direction: 1 | -1) => string | null;
  setLeaveGiftOpen: (open: boolean) => void;
  setOwnerInboxOpen: (open: boolean) => void;
  setCreateTreeOpen: (open: boolean) => void;
  setHowItWorksOpen: (open: boolean) => void;

  submitGift: (input: SubmitGiftInput) => Promise<SubmitGiftResult>;
  approvePendingGift: (giftId: string) => Promise<{ ok: boolean; error?: string }>;
  rejectPendingGift: (giftId: string) => Promise<{ ok: boolean; error?: string }>;
  deleteApprovedGift: (giftId: string) => Promise<{ ok: boolean; error?: string }>;
  generateOneUseVipInvite: () => Promise<{ ok: boolean; url?: string; token?: string; error?: string }>;
  saveTreeConfiguration: (config: TreeConfigInput) => Promise<{ ok: boolean; slug?: string; error?: string }>;

  upsertRealtimeApprovedGift: (gift: GiftItem) => boolean;
  upsertRealtimePendingGift: (item: PendingGiftItem) => boolean;
  removeRealtimeGift: (giftId: string) => void;

  spawnSecretShowerGift: (heightOffset?: number) => GiftItem | null;
  triggerShake: () => void;
  triggerPulse: () => void;
}

export const useSolsticioStore = create<SolsticioState>()(
  persist(
    (set, get) => ({
      atmosphere: 'solsticio',
      edition: 'gres',
      glazeColor: TREE_GLAZE_PALETTE[0].baseHex,
      topper: 'estrella',
      lightsMode: 'navidenas',
      ornamentsStyle: 'cristal',
      snowEnabled: true,
      ambientMusicEnabled: false,
      muted: false,

      authUser: null,
      activeTree: DEFAULT_DEMO_TREE,
      isLoadingTree: false,

      gifts: INITIAL_CURATED_GIFTS,
      demoVaultMessages: Object.fromEntries(
        INITIAL_CURATED_GIFTS.map((g) => [g.id, g.message ?? ''])
      ),
      pendingGifts: INITIAL_DEMO_PENDING,
      vipInvites: [],
      urlVipToken: null,

      selectedGiftId: null,
      hoveredGiftId: null,
      isLeaveGiftOpen: false,
      isOwnerInboxOpen: false,
      isCreateTreeOpen: false,
      isHowItWorksOpen: false,

      shakeTimestamp: 0,
      pulseTimestamp: 0,
      introComplete: false,

      setAtmosphere: (atmosphere) => {
        set({ atmosphere });
        const { activeTree, authUser } = get();
        if (
          isSupabaseConfigured &&
          supabase &&
          authUser &&
          authUser.id === activeTree.ownerId
        ) {
          void supabase.from('trees').update({ atmosphere }).eq('id', activeTree.id);
        }
      },

      setEdition: (edition) => {
        const dbEdition: DbTreeEdition = EDITION_TO_DB[edition];
        set((s) => ({
          edition,
          activeTree: { ...s.activeTree, edition: dbEdition },
          pulseTimestamp: performance.now(),
        }));
        const { activeTree, authUser } = get();
        if (
          isSupabaseConfigured &&
          supabase &&
          authUser &&
          authUser.id === activeTree.ownerId
        ) {
          void supabase
            .from('trees')
            .update({ edition: dbEdition })
            .eq('id', activeTree.id);
        }
      },

      setGlazeColor: (glazeColor) => {
        set((s) => ({
          glazeColor,
          activeTree: { ...s.activeTree, glazeColor },
          pulseTimestamp: performance.now(),
        }));
        const { activeTree, authUser } = get();
        if (isSupabaseConfigured && supabase && authUser && authUser.id === activeTree.ownerId) {
          void supabase.from('trees').update({ glaze_color: glazeColor }).eq('id', activeTree.id);
        }
      },

      setTopper: (topper) => {
        set((s) => ({
          topper,
          activeTree: { ...s.activeTree, topper },
          pulseTimestamp: performance.now(),
        }));
        const { activeTree, authUser } = get();
        if (isSupabaseConfigured && supabase && authUser && authUser.id === activeTree.ownerId) {
          void supabase.from('trees').update({ topper }).eq('id', activeTree.id);
        }
      },

      setLightsMode: (lightsMode) => {
        set((s) => ({
          lightsMode,
          activeTree: { ...s.activeTree, lightsMode },
          pulseTimestamp: performance.now(),
        }));
        const { activeTree, authUser } = get();
        if (isSupabaseConfigured && supabase && authUser && authUser.id === activeTree.ownerId) {
          void supabase.from('trees').update({ lights_mode: lightsMode }).eq('id', activeTree.id);
        }
      },

      setOrnamentsStyle: (ornamentsStyle) => {
        set((s) => ({
          ornamentsStyle,
          activeTree: { ...s.activeTree, ornamentsStyle },
          pulseTimestamp: performance.now(),
        }));
        const { activeTree, authUser } = get();
        if (isSupabaseConfigured && supabase && authUser && authUser.id === activeTree.ownerId) {
          void supabase
            .from('trees')
            .update({ ornaments_style: ornamentsStyle })
            .eq('id', activeTree.id);
        }
      },

      toggleLightsMode: () =>
        set((s) => {
          const next: TreeLightsMode =
            s.lightsMode === 'navidenas'
              ? 'calidas'
              : s.lightsMode === 'calidas'
                ? 'apagadas'
                : 'navidenas';
          return {
            lightsMode: next,
            activeTree: { ...s.activeTree, lightsMode: next },
            pulseTimestamp: performance.now(),
          };
        }),
      toggleSnow: () => set((s) => ({ snowEnabled: !s.snowEnabled })),
      setAmbientMusicEnabled: (ambientMusicEnabled) => set({ ambientMusicEnabled }),
      toggleMuted: () => set((s) => ({ muted: !s.muted })),
      setIntroComplete: (introComplete) => set({ introComplete }),

      setAuthUser: (authUser) => set({ authUser }),

      signInWithGoogle: async (demoRole = 'owner', intent = 'browse') => {
        if (isSupabaseConfigured && supabase) {
          if (isInAppBrowser()) {
            return {
              ok: false,
              error: `Google bloquea el acceso dentro de ${getInAppBrowserName() ?? 'este navegador integrado'}. Abre ${getPublicSiteOrigin()} en Safari o Chrome, o entra con tu correo.`,
            };
          }

          try {
            const { error } = await supabase.auth.signInWithOAuth({
              provider: 'google',
              options: {
                redirectTo: resolveAuthRedirectUrl(intent),
                queryParams: {
                  prompt: 'select_account',
                },
              },
            });
            if (error) {
              return { ok: false, error: formatAuthErrorMessage(error.name, error.message) };
            }
            return { ok: true };
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return { ok: false, error: formatAuthErrorMessage('network', message) };
          }
        }

        // Local Demo Mode 1-Tap Google Sign-In
        const profile = demoRole === 'guest' ? DEMO_GUEST_PROFILE : DEMO_OWNER_PROFILE;
        set({ authUser: profile });
        return { ok: true };
      },

      signInWithEmail: async (email, intent = 'browse') => {
        const trimmed = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
          return { ok: false, error: 'Escribe un correo válido, por ejemplo nombre@correo.com.' };
        }
        if (!isSupabaseConfigured || !supabase) {
          return {
            ok: false,
            error: 'El acceso por correo necesita Supabase configurado en las variables de entorno.',
          };
        }

        try {
          const { error } = await supabase.auth.signInWithOtp({
            email: trimmed,
            options: {
              emailRedirectTo: resolveAuthRedirectUrl(intent),
              shouldCreateUser: true,
            },
          });
          if (error) {
            return { ok: false, error: formatAuthErrorMessage(error.name, error.message) };
          }
          return {
            ok: true,
            message: `Te enviamos un enlace mágico a ${trimmed}. Ábrelo en este dispositivo para entrar.`,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return { ok: false, error: formatAuthErrorMessage('network', message) };
        }
      },

      switchDemoIdentity: (role) => {
        if (isSupabaseConfigured) return;
        set({
          authUser: role === 'guest' ? DEMO_GUEST_PROFILE : DEMO_OWNER_PROFILE,
          isOwnerInboxOpen: false,
        });
      },

      signOut: async () => {
        if (isSupabaseConfigured && supabase) {
          await supabase.auth.signOut();
        }
        set({
          authUser: null,
          isOwnerInboxOpen: false,
        });
      },

      setActiveTreeFromBackend: (tree, approvedGifts, pendingGifts = [], invites = []) => {
        set((s) => ({
          activeTree: tree,
          edition: DB_TO_EDITION[tree.edition] ?? 'gres',
          atmosphere: tree.atmosphere ?? 'solsticio',
          glazeColor: tree.glazeColor ?? s.glazeColor,
          topper: tree.topper ?? s.topper,
          lightsMode: tree.lightsMode ?? s.lightsMode,
          ornamentsStyle: tree.ornamentsStyle ?? s.ornamentsStyle,
          gifts: approvedGifts,
          pendingGifts,
          vipInvites: invites,
          selectedGiftId: null,
        }));
      },

      setIsLoadingTree: (isLoadingTree) => set({ isLoadingTree }),
      setUrlVipToken: (urlVipToken) => set({ urlVipToken }),

      selectGift: (selectedGiftId) => set({ selectedGiftId }),
      setHoveredGift: (hoveredGiftId) => set({ hoveredGiftId }),

      navigateGift: (direction) => {
        const { gifts, selectedGiftId } = get();
        if (gifts.length === 0) return null;
        const currentIdx = gifts.findIndex((g) => g.id === selectedGiftId);
        const nextIdx =
          currentIdx === -1
            ? 0
            : (currentIdx + direction + gifts.length) % gifts.length;
        const nextId = gifts[nextIdx].id;
        set({ selectedGiftId: nextId });
        return nextId;
      },

      setLeaveGiftOpen: (isLeaveGiftOpen) =>
        set((s) => ({
          isLeaveGiftOpen,
          selectedGiftId: isLeaveGiftOpen ? null : s.selectedGiftId,
          isOwnerInboxOpen: isLeaveGiftOpen ? false : s.isOwnerInboxOpen,
          isCreateTreeOpen: isLeaveGiftOpen ? false : s.isCreateTreeOpen,
          isHowItWorksOpen: isLeaveGiftOpen ? false : s.isHowItWorksOpen,
        })),

      setOwnerInboxOpen: (isOwnerInboxOpen) =>
        set((s) => ({
          isOwnerInboxOpen,
          selectedGiftId: isOwnerInboxOpen ? null : s.selectedGiftId,
          isLeaveGiftOpen: isOwnerInboxOpen ? false : s.isLeaveGiftOpen,
          isCreateTreeOpen: isOwnerInboxOpen ? false : s.isCreateTreeOpen,
          isHowItWorksOpen: isOwnerInboxOpen ? false : s.isHowItWorksOpen,
        })),

      setCreateTreeOpen: (isCreateTreeOpen) =>
        set((s) => ({
          isCreateTreeOpen,
          selectedGiftId: isCreateTreeOpen ? null : s.selectedGiftId,
          isLeaveGiftOpen: isCreateTreeOpen ? false : s.isLeaveGiftOpen,
          isOwnerInboxOpen: isCreateTreeOpen ? false : s.isOwnerInboxOpen,
          isHowItWorksOpen: isCreateTreeOpen ? false : s.isHowItWorksOpen,
        })),

      setHowItWorksOpen: (isHowItWorksOpen) => {
        if (isHowItWorksOpen && typeof window !== 'undefined') {
          try {
            window.localStorage.setItem('saveourdate-seen-guide-v1', '1');
          } catch {
            // Ignore storage quota / privacy mode errors
          }
        }
        set((s) => ({
          isHowItWorksOpen,
          selectedGiftId: isHowItWorksOpen ? null : s.selectedGiftId,
          isLeaveGiftOpen: isHowItWorksOpen ? false : s.isLeaveGiftOpen,
          isOwnerInboxOpen: isHowItWorksOpen ? false : s.isOwnerInboxOpen,
          isCreateTreeOpen: isHowItWorksOpen ? false : s.isCreateTreeOpen,
        }));
      },

      submitGift: async (input) => {
        const { authUser, activeTree, gifts, pendingGifts, vipInvites, urlVipToken } =
          get();

        if (!authUser) {
          return {
            ok: false,
            error: 'Inicia sesión con Google en 1 toque para enviar tu regalo.',
          };
        }

        // Pre-flight sanitization (NFKC, anti-URL/phishing/phone/leetspeak)
        const sanitized = sanitizeGiftMessage(input.message);
        if (!sanitized.ok) {
          return { ok: false, error: sanitized.error };
        }

        const effectiveVipToken = (input.vipToken ?? urlVipToken ?? '').trim();

        // A. REAL SUPABASE EDGE FUNCTION FLOW (`submit-gift`)
        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase.functions.invoke('submit-gift', {
            body: {
              treeId: activeTree.id,
              message: sanitized.clean,
              archetype: input.archetype,
              seal: input.seal,
              boxColor: input.bodyColor,
              ribbonColor: input.accentColor,
              pattern: input.pattern,
              ribbonStyle: input.ribbonStyle,
              bowStyle: input.bowStyle,
              charm: input.charm,
              secretAnswer: input.secretAnswer ?? '',
              vipToken: effectiveVipToken,
              isAnonymous: Boolean(input.isAnonymous),
            },
          });

          if (error || !data?.ok) {
            let errMsg =
              data?.error ??
              error?.message ??
              'No se pudo validar el regalo en el servidor.';
            // Extract JSON body message from FunctionsHttpError when available
            try {
              const ctx = (error as { context?: Response })?.context;
              if (ctx && typeof ctx.json === 'function') {
                const bodyJson = await ctx.json();
                if (bodyJson?.error) errMsg = bodyJson.error;
              }
            } catch {
              // Keep fallback message
            }
            return { ok: false, error: errMsg };
          }

          const status: 'approved' | 'pending' = data.status;
          if (status === 'approved' && data.gift) {
            const g = data.gift;
            const newGift: GiftItem = {
              id: g.id,
              treeId: g.tree_id,
              senderUserId: g.sender_user_id,
              sender: g.sender_name,
              senderAvatar: g.sender_avatar,
              senderEmailMasked: g.sender_email_masked,
              message: g.message ?? null,
              isLocked: Boolean(g.is_locked),
              isAnonymous: Boolean(g.is_anonymous),
              unlockAt: activeTree.unlockAt,
              aiVerified: Boolean(g.ai_verified),
              status: 'approved',
              ...giftLookOf({
                archetype: g.archetype,
                seal: g.seal,
                bodyColor: g.box_color,
                accentColor: g.ribbon_color,
                pattern: g.pattern,
                ribbonStyle: g.ribbon_style,
                bowStyle: g.bow_style,
                charm: g.charm,
              }),
              createdAt: g.created_at,
              spawnPosition: [g.spawn_x, 5.6, g.spawn_z],
              spawnRotation: [0.15, g.rotation_y ?? 0, -0.12],
              isFreshDrop: true,
            };
            get().upsertRealtimeApprovedGift(newGift);
          }

          set({ isLeaveGiftOpen: false, urlVipToken: null });
          return { ok: true, status };
        }

        // B. LOCAL DEMO MODE GATEKEEPER (Identical 5-step validation rules)
        const isOwner = authUser.id === activeTree.ownerId;

        // 1. Max 2 gifts per user on same tree
        const sentByUserCount =
          gifts.filter((g) => g.senderUserId === authUser.id).length +
          pendingGifts.filter((p) => p.senderUserId === authUser.id).length;

        if (sentByUserCount >= 2) {
          return {
            ok: false,
            error: 'Ya alcanzaste el límite máximo de 2 regalos en este árbol.',
          };
        }

        // 2. Privacy Mode check
        if (!isOwner && activeTree.privacyMode === 'secret_question') {
          const candidateNorm = normalizeSecretAnswer(input.secretAnswer ?? '');
          if (!candidateNorm) {
            return {
              ok: false,
              error: 'Responde la pregunta secreta del anfitrión para continuar.',
            };
          }
          const candidateHash = await hashSecretAnswerSha256(candidateNorm);
          if (
            activeTree.secretAnswerHash &&
            candidateHash !== activeTree.secretAnswerHash
          ) {
            return {
              ok: false,
              error: 'La respuesta a la pregunta secreta no es correcta.',
            };
          }
        }

        if (!isOwner && activeTree.privacyMode === 'vip_invite') {
          if (!effectiveVipToken) {
            return {
              ok: false,
              error: 'Este árbol requiere un enlace de invitación VIP de un solo uso.',
            };
          }
          const matchingInvite = vipInvites.find(
            (inv) => inv.treeId === activeTree.id && inv.token === effectiveVipToken
          );
          if (!matchingInvite || matchingInvite.usedAt !== null) {
            return {
              ok: false,
              error: 'Esta invitación VIP no es válida o ya fue utilizada.',
            };
          }
          // Consume VIP token atomically
          set((s) => ({
            vipInvites: s.vipInvites.map((inv) =>
              inv.id === matchingInvite.id
                ? { ...inv, usedBy: authUser.id, usedAt: new Date().toISOString() }
                : inv
            ),
            urlVipToken: null,
          }));
        }

        const drop = computeGiftDropSpawn(gifts.length + pendingGifts.length);
        const nowIso = new Date().toISOString();
        const giftId = `gift-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        // 5. Require Approval vs Instant Drop
        if (!isOwner && activeTree.requireApproval) {
          const pendingItem: PendingGiftItem = {
            id: giftId,
            treeId: activeTree.id,
            senderUserId: authUser.id,
            senderName: authUser.name,
            senderAvatar: authUser.avatarUrl,
            senderEmailMasked: authUser.emailMasked || maskEmailAddress(authUser.email),
            archetype: input.archetype,
            seal: input.seal,
            bodyColor: input.bodyColor,
            accentColor: input.accentColor,
            pattern: input.pattern,
            ribbonStyle: input.ribbonStyle,
            bowStyle: input.bowStyle,
            charm: input.charm,
            aiVerified: true,
            spawnX: drop.position[0],
            spawnZ: drop.position[2],
            rotationY: drop.rotation[1],
            createdAt: nowIso,
            _demoSealedMessage: sanitized.clean,
          };

          set((s) => ({
            pendingGifts: [pendingItem, ...s.pendingGifts],
            demoVaultMessages: {
              ...s.demoVaultMessages,
              [giftId]: sanitized.clean,
            },
            isLeaveGiftOpen: false,
          }));
          return { ok: true, status: 'pending' };
        }

        const locked = isTreeTimeLocked(activeTree.unlockAt);
        const approvedGift: GiftItem = {
          id: giftId,
          treeId: activeTree.id,
          senderUserId: authUser.id,
          archetype: input.archetype,
          sender: authUser.name,
          senderAvatar: authUser.avatarUrl,
          senderEmailMasked: authUser.emailMasked || maskEmailAddress(authUser.email),
          message: locked ? null : sanitized.clean,
          isLocked: locked,
          isAnonymous: Boolean(input.isAnonymous),
          unlockAt: activeTree.unlockAt,
          aiVerified: true,
          status: 'approved',
          seal: input.seal,
          bodyColor: input.bodyColor,
          accentColor: input.accentColor,
          pattern: input.pattern,
          ribbonStyle: input.ribbonStyle,
          bowStyle: input.bowStyle,
          charm: input.charm,
          createdAt: nowIso,
          spawnPosition: drop.position,
          spawnRotation: drop.rotation,
          isFreshDrop: true,
        };

        set((s) => ({
          gifts: [...s.gifts, approvedGift],
          demoVaultMessages: {
            ...s.demoVaultMessages,
            [giftId]: sanitized.clean,
          },
          isLeaveGiftOpen: false,
        }));

        return { ok: true, status: 'approved' };
      },

      approvePendingGift: async (giftId) => {
        const { authUser, activeTree, pendingGifts, demoVaultMessages } = get();
        if (!authUser || authUser.id !== activeTree.ownerId) {
          return { ok: false, error: 'Solo el dueño del árbol puede aprobar regalos.' };
        }

        const target = pendingGifts.find((p) => p.id === giftId);
        if (!target) {
          return { ok: false, error: 'Solicitud no encontrada.' };
        }

        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase
            .from('gifts')
            .update({ status: 'approved' })
            .eq('id', giftId);

          if (error) {
            return { ok: false, error: 'No se pudo aprobar el regalo.' };
          }

          // Fetch public_gifts row to respect server-side `unlock_at` message redaction
          const { data: pubRow } = await supabase
            .from('public_gifts')
            .select('*')
            .eq('id', giftId)
            .maybeSingle();

          const locked = pubRow
            ? Boolean(pubRow.is_locked)
            : isTreeTimeLocked(activeTree.unlockAt);

          const droppedGift: GiftItem = {
            id: target.id,
            treeId: target.treeId,
            senderUserId: target.senderUserId,
            archetype: target.archetype,
            sender: target.senderName,
            senderAvatar: target.senderAvatar,
            senderEmailMasked: target.senderEmailMasked,
            message: pubRow?.message ?? null,
            isLocked: locked,
            unlockAt: activeTree.unlockAt,
            aiVerified: target.aiVerified,
            status: 'approved',
            seal: target.seal,
            bodyColor: target.bodyColor,
            accentColor: target.accentColor,
            pattern: target.pattern,
            ribbonStyle: target.ribbonStyle,
            bowStyle: target.bowStyle,
            charm: target.charm,
            createdAt: target.createdAt,
            spawnPosition: [target.spawnX, 5.6, target.spawnZ],
            spawnRotation: [0.18, target.rotationY, -0.15],
            isFreshDrop: true,
          };

          set((s) => ({
            pendingGifts: s.pendingGifts.filter((p) => p.id !== giftId),
          }));
          get().upsertRealtimeApprovedGift(droppedGift);
          return { ok: true };
        }

        // Local Demo Mode Approval -> Live 3D Sky Drop!
        const locked = isTreeTimeLocked(activeTree.unlockAt);
        const fullMsg =
          target._demoSealedMessage ?? demoVaultMessages[target.id] ?? '';

        const droppedGift: GiftItem = {
          id: target.id,
          treeId: target.treeId,
          senderUserId: target.senderUserId,
          archetype: target.archetype,
          sender: target.senderName,
          senderAvatar: target.senderAvatar,
          senderEmailMasked: target.senderEmailMasked,
          message: locked ? null : fullMsg,
          isLocked: locked,
          unlockAt: activeTree.unlockAt,
          aiVerified: target.aiVerified,
          status: 'approved',
          seal: target.seal,
          bodyColor: target.bodyColor,
          accentColor: target.accentColor,
          pattern: target.pattern,
          ribbonStyle: target.ribbonStyle,
          bowStyle: target.bowStyle,
          charm: target.charm,
          createdAt: target.createdAt,
          spawnPosition: [target.spawnX, 5.6, target.spawnZ],
          spawnRotation: [0.18, target.rotationY, -0.15],
          isFreshDrop: true,
        };

        set((s) => ({
          pendingGifts: s.pendingGifts.filter((p) => p.id !== giftId),
          gifts: [...s.gifts, droppedGift],
          demoVaultMessages: fullMsg
            ? { ...s.demoVaultMessages, [target.id]: fullMsg }
            : s.demoVaultMessages,
        }));

        return { ok: true };
      },

      rejectPendingGift: async (giftId) => {
        const { authUser, activeTree } = get();
        if (!authUser || authUser.id !== activeTree.ownerId) {
          return { ok: false, error: 'Solo el dueño del árbol puede rechazar solicitudes.' };
        }

        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase
            .from('gifts')
            .update({ status: 'rejected' })
            .eq('id', giftId);
          if (error) {
            return { ok: false, error: 'No se pudo rechazar la solicitud.' };
          }
        }

        set((s) => ({
          pendingGifts: s.pendingGifts.filter((p) => p.id !== giftId),
        }));
        return { ok: true };
      },

      deleteApprovedGift: async (giftId) => {
        const { authUser, activeTree } = get();
        if (!authUser || authUser.id !== activeTree.ownerId) {
          return { ok: false, error: 'Solo el dueño del árbol puede eliminar regalos.' };
        }

        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.from('gifts').delete().eq('id', giftId);
          if (error) {
            return { ok: false, error: 'No se pudo eliminar el regalo.' };
          }
        }

        set((s) => ({
          gifts: s.gifts.filter((g) => g.id !== giftId),
          selectedGiftId: s.selectedGiftId === giftId ? null : s.selectedGiftId,
        }));
        return { ok: true };
      },

      generateOneUseVipInvite: async () => {
        const { authUser, activeTree } = get();
        if (!authUser || authUser.id !== activeTree.ownerId) {
          return { ok: false, error: 'Solo el dueño del árbol puede generar invitaciones VIP.' };
        }

        const token = generateVipToken();

        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase
            .from('vip_invites')
            .insert({
              tree_id: activeTree.id,
              token,
            })
            .select('*')
            .single();

          if (error || !data) {
            return { ok: false, error: 'No se pudo crear la invitación VIP.' };
          }

          const record: VipInviteRecord = {
            id: data.id,
            treeId: data.tree_id,
            token: data.token,
            usedBy: data.used_by,
            usedAt: data.used_at,
            createdAt: data.created_at,
          };

          set((s) => ({ vipInvites: [record, ...s.vipInvites] }));
        } else {
          const record: VipInviteRecord = {
            id: `vip-${Date.now()}`,
            treeId: activeTree.id,
            token,
            usedBy: null,
            usedAt: null,
            createdAt: new Date().toISOString(),
          };
          set((s) => ({ vipInvites: [record, ...s.vipInvites] }));
        }

        const url = buildTreeShareUrl(activeTree.slug, token);
        return { ok: true, url, token };
      },

      saveTreeConfiguration: async (config) => {
        const { authUser, activeTree, demoVaultMessages } = get();
        if (!authUser) {
          return { ok: false, error: 'Inicia sesión con Google primero.' };
        }

        const dbEdition = EDITION_TO_DB[config.edition];
        const cleanQuestion =
          config.privacyMode === 'secret_question'
            ? (config.secretQuestion ?? '').trim()
            : null;

        if (config.privacyMode === 'secret_question' && !cleanQuestion) {
          return { ok: false, error: 'Escribe la pregunta secreta para tus amigos.' };
        }

        let answerHash = activeTree.secretAnswerHash ?? null;
        if (config.privacyMode === 'secret_question') {
          if (config.secretAnswerPlain && config.secretAnswerPlain.trim()) {
            answerHash = await hashSecretAnswerSha256(config.secretAnswerPlain);
          } else if (!answerHash) {
            return { ok: false, error: 'Define la respuesta de la pregunta secreta.' };
          }
        } else {
          answerHash = null;
        }

        const desiredSlug = slugifyTreeName(
          config.slug || config.ownerName || authUser.name
        );
        const nextGlaze = config.glazeColor ?? get().glazeColor;
        const nextTopper = config.topper ?? get().topper;
        const nextLights = config.lightsMode ?? get().lightsMode;
        const nextOrnaments = config.ornamentsStyle ?? get().ornamentsStyle;
        const shouldClose = !config.keepModalOpen;

        if (isSupabaseConfigured && supabase) {
          const isUpdatingOwn =
            !config.createNew && authUser.id === activeTree.ownerId;

          if (isUpdatingOwn) {
            const { data, error } = await supabase
              .from('trees')
              .update({
                slug: desiredSlug,
                owner_name: (config.ownerName ?? authUser.name).trim(),
                edition: dbEdition,
                atmosphere: config.atmosphere,
                glaze_color: nextGlaze,
                topper: nextTopper,
                lights_mode: nextLights,
                ornaments_style: nextOrnaments,
                unlock_at: config.unlockAt,
                privacy_mode: config.privacyMode,
                secret_question: cleanQuestion,
                ...(config.secretAnswerPlain?.trim()
                  ? { secret_answer_hash: answerHash }
                  : {}),
                require_approval: config.requireApproval,
              })
              .eq('id', activeTree.id)
              .select(
                'id, slug, owner_id, owner_name, edition, atmosphere, glaze_color, topper, lights_mode, ornaments_style, unlock_at, privacy_mode, secret_question, require_approval, created_at'
              )
              .single();

            if (error || !data) {
              return { ok: false, error: error?.message ?? 'Error al guardar el árbol.' };
            }

            const updatedTree: TreeRecord = {
              id: data.id,
              slug: data.slug,
              ownerId: data.owner_id,
              ownerName: data.owner_name,
              edition: data.edition,
              atmosphere: data.atmosphere,
              glazeColor: data.glaze_color ?? nextGlaze,
              topper: (data.topper as TreeTopperType) ?? nextTopper,
              lightsMode: (data.lights_mode as TreeLightsMode) ?? nextLights,
              ornamentsStyle: (data.ornaments_style as TreeOrnamentsStyle) ?? nextOrnaments,
              unlockAt: data.unlock_at,
              privacyMode: data.privacy_mode,
              secretQuestion: data.secret_question,
              secretAnswerHash: answerHash,
              requireApproval: data.require_approval,
              createdAt: data.created_at,
            };

            window.history.replaceState({}, '', `/t/${encodeURIComponent(updatedTree.slug)}`);

            set({
              activeTree: updatedTree,
              edition: config.edition,
              atmosphere: config.atmosphere,
              glazeColor: nextGlaze,
              topper: nextTopper,
              lightsMode: nextLights,
              ornamentsStyle: nextOrnaments,
              ...(shouldClose ? { isCreateTreeOpen: false } : {}),
            });
            return { ok: true, slug: updatedTree.slug };
          }

          // Create new tree in Supabase
          const { data, error } = await supabase
            .from('trees')
            .insert({
              slug: desiredSlug,
              owner_id: authUser.id,
              owner_name: (config.ownerName ?? authUser.name).trim(),
              edition: dbEdition,
              atmosphere: config.atmosphere,
              glaze_color: nextGlaze,
              topper: nextTopper,
              lights_mode: nextLights,
              ornaments_style: nextOrnaments,
              unlock_at: config.unlockAt,
              privacy_mode: config.privacyMode,
              secret_question: cleanQuestion,
              secret_answer_hash: answerHash,
              require_approval: config.requireApproval,
            })
            .select(
              'id, slug, owner_id, owner_name, edition, atmosphere, glaze_color, topper, lights_mode, ornaments_style, unlock_at, privacy_mode, secret_question, require_approval, created_at'
            )
            .single();

          if (error || !data) {
            const msg = error?.message?.includes('duplicate')
              ? 'Ese enlace ya está ocupado; prueba agregando un número o apellido.'
              : (error?.message ?? 'No se pudo crear el árbol.');
            return { ok: false, error: msg };
          }

          const createdTree: TreeRecord = {
            id: data.id,
            slug: data.slug,
            ownerId: data.owner_id,
            ownerName: data.owner_name,
            edition: data.edition,
            atmosphere: data.atmosphere,
            glazeColor: data.glaze_color ?? nextGlaze,
            topper: (data.topper as TreeTopperType) ?? nextTopper,
            lightsMode: (data.lights_mode as TreeLightsMode) ?? nextLights,
            ornamentsStyle: (data.ornaments_style as TreeOrnamentsStyle) ?? nextOrnaments,
            unlockAt: data.unlock_at,
            privacyMode: data.privacy_mode,
            secretQuestion: data.secret_question,
            secretAnswerHash: answerHash,
            requireApproval: data.require_approval,
            createdAt: data.created_at,
          };

          window.history.replaceState({}, '', `/t/${encodeURIComponent(createdTree.slug)}`);

          set({
            activeTree: createdTree,
            edition: config.edition,
            atmosphere: config.atmosphere,
            glazeColor: nextGlaze,
            topper: nextTopper,
            lightsMode: nextLights,
            ornamentsStyle: nextOrnaments,
            gifts: [],
            pendingGifts: [],
            vipInvites: [],
            ...(shouldClose ? { isCreateTreeOpen: false } : {}),
          });
          return { ok: true, slug: createdTree.slug };
        }

        // Local Demo Mode tree configuration / creation
        const locked = isTreeTimeLocked(config.unlockAt);
        const updatedTree: TreeRecord = {
          id: config.createNew ? `demo-tree-${Date.now()}` : activeTree.id,
          slug: desiredSlug,
          ownerId: authUser.id,
          ownerName: (config.ownerName ?? authUser.name).trim(),
          edition: dbEdition,
          atmosphere: config.atmosphere,
          glazeColor: nextGlaze,
          topper: nextTopper,
          lightsMode: nextLights,
          ornamentsStyle: nextOrnaments,
          unlockAt: config.unlockAt,
          privacyMode: config.privacyMode,
          secretQuestion: cleanQuestion,
          secretAnswerHash: answerHash,
          requireApproval: config.requireApproval,
          createdAt: config.createNew ? new Date().toISOString() : activeTree.createdAt,
        };

        window.history.replaceState({}, '', `/t/${encodeURIComponent(updatedTree.slug)}`);

        set((s) => ({
          activeTree: updatedTree,
          edition: config.edition,
          atmosphere: config.atmosphere,
          glazeColor: nextGlaze,
          topper: nextTopper,
          lightsMode: nextLights,
          ornamentsStyle: nextOrnaments,
          gifts: config.createNew
            ? []
            : s.gifts.map((g) => ({
                ...g,
                isLocked: locked,
                unlockAt: config.unlockAt,
                message: locked ? null : (demoVaultMessages[g.id] ?? g.message),
              })),
          pendingGifts: config.createNew ? [] : s.pendingGifts,
          vipInvites: config.createNew ? [] : s.vipInvites,
          ...(shouldClose ? { isCreateTreeOpen: false } : {}),
        }));

        return { ok: true, slug: updatedTree.slug };
      },

      upsertRealtimeApprovedGift: (incoming) => {
        const exists = get().gifts.some((g) => g.id === incoming.id);
        if (exists) {
          set((s) => ({
            gifts: s.gifts.map((g) =>
              g.id === incoming.id
                ? {
                    ...g,
                    message: incoming.message ?? g.message,
                    isLocked: incoming.isLocked ?? g.isLocked,
                  }
                : g
            ),
            pendingGifts: s.pendingGifts.filter((p) => p.id !== incoming.id),
          }));
          return false;
        }

        set((s) => ({
          gifts: [...s.gifts, incoming],
          pendingGifts: s.pendingGifts.filter((p) => p.id !== incoming.id),
        }));
        return true;
      },

      upsertRealtimePendingGift: (item) => {
        const alreadyInPending = get().pendingGifts.some((p) => p.id === item.id);
        const alreadyInApproved = get().gifts.some((g) => g.id === item.id);
        if (alreadyInPending || alreadyInApproved) return false;

        set((s) => ({
          pendingGifts: [item, ...s.pendingGifts],
        }));
        return true;
      },

      removeRealtimeGift: (giftId) => {
        set((s) => ({
          gifts: s.gifts.filter((g) => g.id !== giftId),
          pendingGifts: s.pendingGifts.filter((p) => p.id !== giftId),
          selectedGiftId: s.selectedGiftId === giftId ? null : s.selectedGiftId,
        }));
      },

      spawnSecretShowerGift: (heightOffset = 0) => {
        const currentGifts = get().gifts;
        if (currentGifts.length >= 12) return null;

        const template =
          SECRET_SHOWER_OFFERINGS[currentGifts.length % SECRET_SHOWER_OFFERINGS.length];
        const drop = computeGiftDropSpawn(
          currentGifts.length + Math.floor(Math.random() * 3)
        );
        const locked = isTreeTimeLocked(get().activeTree.unlockAt);
        const id = `shower-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        const showerGift: GiftItem = {
          id,
          treeId: get().activeTree.id,
          archetype: template.archetype,
          sender: template.sender,
          aiVerified: true,
          status: 'approved',
          message: locked ? null : template.message,
          isLocked: locked,
          unlockAt: get().activeTree.unlockAt,
          seal: template.seal,
          bodyColor: template.bodyColor,
          accentColor: template.accentColor,
          createdAt: new Date().toISOString(),
          spawnPosition: [drop.position[0], 5.45 + heightOffset, drop.position[2]],
          spawnRotation: drop.rotation,
          isFreshDrop: true,
        };

        set((s) => ({
          gifts: [...s.gifts, showerGift],
          demoVaultMessages: {
            ...s.demoVaultMessages,
            [id]: template.message,
          },
        }));

        return showerGift;
      },

      triggerShake: () => {
        const now = performance.now();
        set({
          shakeTimestamp: now,
          pulseTimestamp: now,
        });
      },

      triggerPulse: () => set({ pulseTimestamp: performance.now() }),
    }),
    {
      name: 'solsticio-collection-v2',
      partialize: (state) => ({
        atmosphere: state.atmosphere,
        edition: state.edition,
        glazeColor: state.glazeColor,
        topper: state.topper,
        lightsMode: state.lightsMode,
        ornamentsStyle: state.ornamentsStyle,
        snowEnabled: state.snowEnabled,
        activeTree: state.activeTree,
        demoVaultMessages: state.demoVaultMessages,
        pendingGifts: state.pendingGifts,
        vipInvites: state.vipInvites,
        gifts: state.gifts.slice(0, 12).map((g, idx) => {
          if (!g.isFreshDrop) return g;
          const angle = idx * 2.39996 + 0.4;
          const rad = 1.35 + (idx % 3) * 0.22;
          return {
            ...g,
            isFreshDrop: false,
            spawnPosition: [Math.cos(angle) * rad, 0.34, Math.sin(angle) * rad] as [
              number,
              number,
              number,
            ],
          };
        }),
      }),
    }
  )
);
