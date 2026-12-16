export type AtmosphereMode = 'marfil' | 'ocaso' | 'solsticio';

export type TreeEdition = 'gres' | 'cristal' | 'obsidiana';

export type DbTreeEdition = 'ceramic' | 'crystal' | 'obsidian';

export type PrivacyMode = 'google_only' | 'secret_question' | 'vip_invite';

export type GiftStatus = 'pending' | 'approved' | 'rejected';

export type GiftArchetype = 'atelier' | 'hatbox' | 'orb';

export type WaxSealId = 'deseo' | 'carino' | 'gratitud' | 'nostalgia';

export interface AuthUserProfile {
  id: string;
  name: string;
  email: string;
  emailMasked: string;
  avatarUrl: string | null;
  isDemo?: boolean;
}

export interface TreeRecord {
  id: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  edition: DbTreeEdition;
  atmosphere: AtmosphereMode;
  unlockAt: string | null;
  privacyMode: PrivacyMode;
  secretQuestion: string | null;
  secretAnswerHash?: string | null;
  requireApproval: boolean;
  createdAt: string;
}

export interface VipInviteRecord {
  id: string;
  treeId: string;
  token: string;
  usedBy: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface WaxSealOption {
  id: WaxSealId;
  symbol: string;
  label: string;
  waxHex: string;
}

export interface GiftColorSwatch {
  id: string;
  name: string;
  hex: string;
}

export interface GiftItem {
  id: string;
  treeId?: string;
  senderUserId?: string;
  archetype: GiftArchetype;
  sender: string;
  senderAvatar?: string | null;
  senderEmailMasked?: string | null;
  message: string | null;
  isLocked?: boolean;
  unlockAt?: string | null;
  aiVerified?: boolean;
  status?: GiftStatus;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
  createdAt: string;
  spawnPosition: [number, number, number];
  spawnRotation: [number, number, number];
  isFreshDrop?: boolean;
}

/**
 * Spoiler-free pending gift request shown in the Tree Owner's moderation tray (NEVER includes `message`).
 */
export interface PendingGiftItem {
  id: string;
  treeId: string;
  senderUserId: string;
  senderName: string;
  senderAvatar: string | null;
  senderEmailMasked: string | null;
  archetype: GiftArchetype;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
  aiVerified: boolean;
  spawnX: number;
  spawnZ: number;
  rotationY: number;
  createdAt: string;
  /** Stored only locally in Demo Mode memory so approving unlocks it later; never sent over network in Supabase */
  _demoSealedMessage?: string;
}

export const EDITION_TO_DB: Record<TreeEdition, DbTreeEdition> = {
  gres: 'ceramic',
  cristal: 'crystal',
  obsidiana: 'obsidian',
};

export const DB_TO_EDITION: Record<DbTreeEdition, TreeEdition> = {
  ceramic: 'gres',
  crystal: 'cristal',
  obsidian: 'obsidiana',
};

export const PRIVACY_MODE_META: Record<
  PrivacyMode,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  google_only: {
    label: 'Identidad Google verificada',
    shortLabel: 'Solo Google',
    description: 'Cualquier amigo con cuenta real de Google (máx. 2 regalos).',
  },
  secret_question: {
    label: 'Pregunta secreta entre amigos',
    shortLabel: 'Pregunta secreta',
    description: 'Solo quienes conocen la respuesta a tu pregunta pueden enviarte un regalo.',
  },
  vip_invite: {
    label: 'Invitación VIP de 1 uso (WhatsApp)',
    shortLabel: 'Solo link VIP',
    description: 'Cada enlace generado sirve exactamente para un regalo y caduca al usarse.',
  },
};

export const WAX_SEALS: Record<WaxSealId, WaxSealOption> = {
  deseo: {
    id: 'deseo',
    symbol: '✦',
    label: 'Deseo',
    waxHex: '#8b2e28',
  },
  carino: {
    id: 'carino',
    symbol: '♡',
    label: 'Cariño',
    waxHex: '#96423b',
  },
  gratitud: {
    id: 'gratitud',
    symbol: '☼',
    label: 'Gratitud',
    waxHex: '#9c7132',
  },
  nostalgia: {
    id: 'nostalgia',
    symbol: '☾',
    label: 'Nostalgia',
    waxHex: '#2f4550',
  },
};

export const GIFT_PAPER_PALETTE: GiftColorSwatch[] = [
  { id: 'marfil-algodon', name: 'Algodón Crudo', hex: '#efeae0' },
  { id: 'salvia-invernal', name: 'Salvia Invernal', hex: '#435d4f' },
  { id: 'terracota-arcilla', name: 'Arcilla Cocida', hex: '#a5543e' },
  { id: 'burdeos-laca', name: 'Burdeos Laca', hex: '#5f2329' },
  { id: 'azul-pizarra', name: 'Pizarra Nórdica', hex: '#2e3c49' },
  { id: 'carbon-piedra', name: 'Basalto Suave', hex: '#262729' },
];

export const GIFT_RIBBON_PALETTE: GiftColorSwatch[] = [
  { id: 'oro-champan', name: 'Oro Champán', hex: '#d8b777' },
  { id: 'seda-marfil', name: 'Seda Marfil', hex: '#f4efe4' },
  { id: 'cobre-brunido', name: 'Cobre Bruñido', hex: '#b86f49' },
  { id: 'carmesi-satin', name: 'Carmesí Satén', hex: '#8c2d32' },
  { id: 'bosque-profundo', name: 'Verde Musgo', hex: '#254235' },
];

export const ATMOSPHERE_META: Record<
  AtmosphereMode,
  {
    label: string;
    subtitle: string;
    bgHex: string;
    posterPaperHex: string;
    posterInkHex: string;
    posterBorderHex: string;
  }
> = {
  marfil: {
    label: 'Marfil',
    subtitle: 'Luz cenital de galería',
    bgHex: '#e4e4df',
    posterPaperHex: '#efeee9',
    posterInkHex: '#1b1b19',
    posterBorderHex: 'rgba(27, 27, 25, 0.16)',
  },
  ocaso: {
    label: 'Ocaso',
    subtitle: 'Resplandor crepuscular',
    bgHex: '#2a1c19',
    posterPaperHex: '#231917',
    posterInkHex: '#f2e7dc',
    posterBorderHex: 'rgba(242, 231, 220, 0.2)',
  },
  solsticio: {
    label: 'Solsticio',
    subtitle: 'Aurora boreal y gala nocturna',
    bgHex: '#090c14',
    posterPaperHex: '#0c101a',
    posterInkHex: '#f1ede4',
    posterBorderHex: 'rgba(216, 183, 119, 0.25)',
  },
};

export const EDITION_META: Record<
  TreeEdition,
  {
    label: string;
    materialNote: string;
  }
> = {
  gres: {
    label: 'Gres',
    materialNote: 'Cerámica japonesa torneada',
  },
  cristal: {
    label: 'Cristal',
    materialNote: 'Vidrio soplado refractivo de Murano',
  },
  obsidiana: {
    label: 'Obsidiana',
    materialNote: 'Basalto volcánico mate y oro 24k',
  },
};
