export type AtmosphereMode = 'marfil' | 'ocaso' | 'solsticio';

export type TreeEdition = 'gres' | 'cristal' | 'obsidiana';

export type TreeLightsMode = 'navidenas' | 'calidas' | 'apagadas';

export type TreeTopperType = 'estrella' | 'luna' | 'rombo' | 'corazon' | 'flor';

export type TreeOrnamentsStyle = 'cristal' | 'antiguas' | 'ceramica' | 'sin';

export interface TreeGlazePreset {
  id: string;
  name: string;
  baseHex: string;
  topHex: string;
}

export const TREE_GLAZE_PALETTE: readonly TreeGlazePreset[] = [
  { id: 'pino', name: 'Pino Celadón', baseHex: '#1b362b', topHex: '#3f6454' },
  { id: 'salvia', name: 'Salvia Nórdica', baseHex: '#3f574b', topHex: '#6a8778' },
  { id: 'tinta', name: 'Azul Tinta', baseHex: '#1a273b', topHex: '#354b6e' },
  { id: 'burdeos', name: 'Rojo Burdeos', baseHex: '#4f181f', topHex: '#7d2b35' },
  { id: 'alabastro', name: 'Marfil Alabastro', baseHex: '#bfb7a6', topHex: '#e6dfd1' },
  { id: 'ciruela', name: 'Ciruela Noche', baseHex: '#362138', topHex: '#5c3c5f' },
  { id: 'rosa', name: 'Rosa Ceniza', baseHex: '#7d5659', topHex: '#ad8084' },
  { id: 'cerceta', name: 'Cerceta Polar', baseHex: '#19454d', topHex: '#32707a' },
  { id: 'obsidiana', name: 'Basalto Negro', baseHex: '#14161a', topHex: '#262a32' },
];

export type DbTreeEdition = 'ceramic' | 'crystal' | 'obsidian';

export type PrivacyMode = 'google_only' | 'secret_question' | 'vip_invite';

export type GiftStatus = 'pending' | 'approved' | 'rejected';

export type GiftArchetype =
  | 'atelier'
  | 'hatbox'
  | 'orb'
  | 'cofre'
  | 'bombonera'
  | 'prisma';

export type WaxSealId =
  | 'deseo'
  | 'carino'
  | 'gratitud'
  | 'nostalgia'
  | 'alegria'
  | 'paz'
  | 'promesa'
  | 'hogar';

export type GiftPattern = 'liso' | 'raya' | 'motas' | 'damasco' | 'constelacion';

export type RibbonStyle = 'cruz' | 'banda' | 'diagonal';

export type BowStyle = 'lazo' | 'roseton' | 'nudo' | 'sin';

export type GiftCharm = 'ninguno' | 'estrella' | 'campana' | 'ramita';

export interface GiftLook {
  archetype: GiftArchetype;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
  pattern: GiftPattern;
  ribbonStyle: RibbonStyle;
  bowStyle: BowStyle;
  charm: GiftCharm;
}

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
  glazeColor?: string;
  topper?: TreeTopperType;
  lightsMode?: TreeLightsMode;
  ornamentsStyle?: TreeOrnamentsStyle;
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
  /** True when the sender chose to stay anonymous: the public UI never shows their name/avatar. */
  isAnonymous?: boolean;
  unlockAt?: string | null;
  aiVerified?: boolean;
  status?: GiftStatus;
  seal: WaxSealId;
  bodyColor: string;
  accentColor: string;
  pattern?: GiftPattern;
  ribbonStyle?: RibbonStyle;
  bowStyle?: BowStyle;
  charm?: GiftCharm;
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
  pattern?: GiftPattern;
  ribbonStyle?: RibbonStyle;
  bowStyle?: BowStyle;
  charm?: GiftCharm;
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
  alegria: {
    id: 'alegria',
    symbol: '✧',
    label: 'Alegría',
    waxHex: '#a15c28',
  },
  paz: {
    id: 'paz',
    symbol: '◦',
    label: 'Paz',
    waxHex: '#3d5c4e',
  },
  promesa: {
    id: 'promesa',
    symbol: '∞',
    label: 'Promesa',
    waxHex: '#6d3d55',
  },
  hogar: {
    id: 'hogar',
    symbol: '⌂',
    label: 'Hogar',
    waxHex: '#7a4a32',
  },
};

export const GIFT_PAPER_PALETTE: GiftColorSwatch[] = [
  { id: 'marfil-algodon', name: 'Algodón Crudo', hex: '#efeae0' },
  { id: 'lino-tostado', name: 'Lino Tostado', hex: '#d9c7a4' },
  { id: 'salvia-invernal', name: 'Salvia Invernal', hex: '#435d4f' },
  { id: 'oliva-seco', name: 'Oliva Seco', hex: '#6d6a45' },
  { id: 'terracota-arcilla', name: 'Arcilla Cocida', hex: '#a5543e' },
  { id: 'rosa-ceniza', name: 'Rosa Ceniza', hex: '#b98484' },
  { id: 'burdeos-laca', name: 'Burdeos Laca', hex: '#5f2329' },
  { id: 'ciruela-noche', name: 'Ciruela Noche', hex: '#4a3048' },
  { id: 'azul-pizarra', name: 'Pizarra Nórdica', hex: '#2e3c49' },
  { id: 'azul-hielo', name: 'Azul Hielo', hex: '#8ea4b5' },
  { id: 'carbon-piedra', name: 'Basalto Suave', hex: '#262729' },
  { id: 'oro-viejo', name: 'Oro Viejo', hex: '#c4a46a' },
];

export const GIFT_RIBBON_PALETTE: GiftColorSwatch[] = [
  { id: 'oro-champan', name: 'Oro Champán', hex: '#d8b777' },
  { id: 'seda-marfil', name: 'Seda Marfil', hex: '#f4efe4' },
  { id: 'cobre-brunido', name: 'Cobre Bruñido', hex: '#b86f49' },
  { id: 'carmesi-satin', name: 'Carmesí Satén', hex: '#8c2d32' },
  { id: 'bosque-profundo', name: 'Verde Musgo', hex: '#254235' },
  { id: 'plata-fria', name: 'Plata Fría', hex: '#c5c8ce' },
  { id: 'azul-medianoche', name: 'Azul Medianoche', hex: '#243656' },
  { id: 'rosa-te', name: 'Rosa Té', hex: '#d7a3a0' },
  { id: 'negro-laca', name: 'Negro Laca', hex: '#1a1b1e' },
  { id: 'ambar-miel', name: 'Ámbar Miel', hex: '#c9843a' },
];

export const GIFT_ARCHETYPE_META: Record<
  GiftArchetype,
  { title: string; subtitle: string; cardLabel: string }
> = {
  atelier: { title: 'Atelier', subtitle: 'Caja cuadrada', cardLabel: 'Atelier Algodón' },
  hatbox: { title: 'Maison', subtitle: 'Sombrerera', cardLabel: 'Maison Satén' },
  orb: { title: 'Orbe', subtitle: 'Cristal óptico', cardLabel: 'Cristal Murano' },
  cofre: { title: 'Cofre', subtitle: 'Estuche largo', cardLabel: 'Cofre de Viaje' },
  bombonera: { title: 'Bombonera', subtitle: 'Caja baja', cardLabel: 'Bombonera' },
  prisma: { title: 'Prisma', subtitle: 'Seis caras', cardLabel: 'Prisma de Invierno' },
};

export const GIFT_PATTERN_META: Record<GiftPattern, { label: string }> = {
  liso: { label: 'Liso' },
  raya: { label: 'Raya fina' },
  motas: { label: 'Motas' },
  damasco: { label: 'Damasco' },
  constelacion: { label: 'Constelación' },
};

export const RIBBON_STYLE_META: Record<RibbonStyle, { label: string }> = {
  cruz: { label: 'Cruz' },
  banda: { label: 'Banda' },
  diagonal: { label: 'Diagonal' },
};

export const BOW_STYLE_META: Record<BowStyle, { label: string }> = {
  lazo: { label: 'Lazo' },
  roseton: { label: 'Rosetón' },
  nudo: { label: 'Nudo' },
  sin: { label: 'Sin moño' },
};

export const GIFT_CHARM_META: Record<GiftCharm, { label: string }> = {
  ninguno: { label: 'Ninguno' },
  estrella: { label: 'Estrella' },
  campana: { label: 'Campana' },
  ramita: { label: 'Ramita' },
};

export const GIFT_ARCHETYPES = Object.keys(GIFT_ARCHETYPE_META) as GiftArchetype[];
export const GIFT_PATTERNS = Object.keys(GIFT_PATTERN_META) as GiftPattern[];
export const RIBBON_STYLES = Object.keys(RIBBON_STYLE_META) as RibbonStyle[];
export const BOW_STYLES = Object.keys(BOW_STYLE_META) as BowStyle[];
export const GIFT_CHARMS = Object.keys(GIFT_CHARM_META) as GiftCharm[];
export const WAX_SEAL_IDS = Object.keys(WAX_SEALS) as WaxSealId[];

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
