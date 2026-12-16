import {
  BOW_STYLES,
  GIFT_ARCHETYPES,
  GIFT_CHARMS,
  GIFT_PATTERNS,
  RIBBON_STYLES,
  WAX_SEALS,
  type BowStyle,
  type GiftArchetype,
  type GiftCharm,
  type GiftLook,
  type GiftPattern,
  type RibbonStyle,
  type WaxSealId,
} from '../types/solsticio';

const HEX = /^#[0-9a-fA-F]{6}$/;

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function defaultRibbonStyle(archetype: GiftArchetype): RibbonStyle {
  if (archetype === 'hatbox' || archetype === 'bombonera' || archetype === 'orb') {
    return 'banda';
  }
  return 'cruz';
}

export function giftLookOf(input: {
  archetype?: unknown;
  seal?: unknown;
  bodyColor?: unknown;
  accentColor?: unknown;
  pattern?: unknown;
  ribbonStyle?: unknown;
  bowStyle?: unknown;
  charm?: unknown;
}): GiftLook {
  const archetype = pick(input.archetype, GIFT_ARCHETYPES, 'atelier');
  const seal = pick(
    input.seal,
    Object.keys(WAX_SEALS) as WaxSealId[],
    'deseo'
  );

  return {
    archetype,
    seal,
    bodyColor:
      typeof input.bodyColor === 'string' && HEX.test(input.bodyColor)
        ? input.bodyColor
        : '#efeae0',
    accentColor:
      typeof input.accentColor === 'string' && HEX.test(input.accentColor)
        ? input.accentColor
        : '#d8b777',
    pattern: pick(input.pattern, GIFT_PATTERNS, 'liso'),
    ribbonStyle: pick(input.ribbonStyle, RIBBON_STYLES, defaultRibbonStyle(archetype)),
    bowStyle: pick(input.bowStyle, BOW_STYLES, 'lazo'),
    charm: pick(input.charm, GIFT_CHARMS, 'ninguno'),
  };
}

export function randomGiftLook(): GiftLook {
  const pickOne = <T,>(items: readonly T[]) =>
    items[Math.floor(Math.random() * items.length)];

  const curatedArchetypes: readonly GiftArchetype[] = ['atelier', 'hatbox', 'cofre', 'orb'];
  const archetype = pickOne(curatedArchetypes);

  // Curated high-contrast luxury pairings so body & satin ribbon always flatter each other
  const pairings: ReadonlyArray<{ body: string; accent: string }> = [
    { body: '#efeae0', accent: '#99262c' }, // Algodón Crudo + Carmesí Navidad
    { body: '#efeae0', accent: '#d8b777' }, // Algodón Crudo + Oro Champán
    { body: '#2d4c3e', accent: '#d8b777' }, // Pino Noble + Oro Champán
    { body: '#7a2229', accent: '#f4efe4' }, // Rojo Laca + Seda Marfil
    { body: '#7a2229', accent: '#d8b777' }, // Rojo Laca + Oro Champán
    { body: '#243656', accent: '#d8b777' }, // Azul Noche + Oro Champán
    { body: '#d9c7a4', accent: '#254235' }, // Lino Champán + Verde Bosque
    { body: '#222428', accent: '#d8b777' }, // Obsidiana + Oro 24k
    { body: '#a5543e', accent: '#f4efe4' }, // Terracota + Seda Marfil
    { body: '#8ea4b5', accent: '#f4efe4' }, // Azul Hielo + Seda Marfil
  ];
  const pair = pickOne(pairings);
  const curatedSeals: readonly WaxSealId[] = ['deseo', 'carino', 'gratitud', 'nostalgia'];
  const curatedPatterns: readonly GiftPattern[] = ['liso', 'liso', 'raya', 'constelacion'];

  const preset = pickOne([
    { ribbonStyle: 'cruz' as RibbonStyle, bowStyle: 'lazo' as BowStyle, charm: 'ninguno' as GiftCharm },
    {
      ribbonStyle: (archetype === 'hatbox' ? 'banda' : 'cruz') as RibbonStyle,
      bowStyle: 'roseton' as BowStyle,
      charm: 'estrella' as GiftCharm,
    },
    { ribbonStyle: 'banda' as RibbonStyle, bowStyle: 'lazo' as BowStyle, charm: 'ninguno' as GiftCharm },
  ]);

  return {
    archetype,
    seal: pickOne(curatedSeals),
    bodyColor: pair.body,
    accentColor: pair.accent,
    pattern: archetype === 'orb' ? 'liso' : pickOne(curatedPatterns),
    ribbonStyle: preset.ribbonStyle,
    bowStyle: preset.bowStyle,
    charm: archetype === 'orb' ? 'ninguno' : preset.charm,
  };
}

export function isGlassArchetype(archetype: GiftArchetype): boolean {
  return archetype === 'orb';
}

export type { BowStyle, GiftCharm, GiftPattern, RibbonStyle };
