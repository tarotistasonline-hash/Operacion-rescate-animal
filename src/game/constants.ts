import {
  AnimalSpecies,
  BiomeConfig,
  BiomeId,
  DifficultyConfig,
  DifficultyId,
  SelectedBiomeSetting,
  SpeciesInfo,
} from './types';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 820;

export const SANCTUARY_ZONE = {
  x: Math.round(ARENA_WIDTH * 0.56),
  y: Math.round(ARENA_HEIGHT * 0.77),
  radius: 84,
};

export const DETENTION_ZONE = {
  x: 165,
  y: 665,
  radius: 74,
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  novato: {
    id: 'novato',
    label: 'Guardabosques Novato',
    subtitle: '6 vidas · Disparos lentos · Ideal para empezar',
    maxLives: 6,
    bulletSpeedMultiplier: 0.72,
    aimDurationMultiplier: 1.35,
    scoreMultiplier: 1.0,
  },
  protector: {
    id: 'protector',
    label: 'Protector Experto',
    subtitle: '5 vidas · Ritmo equilibrado · Desafío estándar',
    maxLives: 5,
    bulletSpeedMultiplier: 0.92,
    aimDurationMultiplier: 1.12,
    scoreMultiplier: 1.25,
  },
  leyenda: {
    id: 'leyenda',
    label: 'Leyenda del Refugio',
    subtitle: '4 vidas · Balas rápidas · Puntuación x1.5',
    maxLives: 4,
    bulletSpeedMultiplier: 1.12,
    aimDurationMultiplier: 0.92,
    scoreMultiplier: 1.5,
  },
};

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  bosque: {
    id: 'bosque',
    name: 'Bosque Nublado',
    description: 'Senderos de musgo y arroyos cristalinos donde refugiar a osos de anteojos, colibríes, zorros y cervatillos.',
    imagePath: '/src/assets/images/arena_sanctuary_map_1796601099187.jpg',
    groundColor: '#173526',
    groundAccent: '#1f4431',
    foliageColor: '#2a5a40',
    sanctuaryColor: '#10b981',
    ambientGlow: 'rgba(251, 191, 36, 0.1)',
    speciesPool: ['cervatillo', 'zorro', 'tucan', 'oso_anteojos', 'colibri'],
  },
  sabana: {
    id: 'sabana',
    name: 'Sabana Dorada',
    description: 'Praderas cálidas al atardecer con pumas dorados, flamencos rosados y cachorros de jaguar.',
    imagePath: '/src/assets/images/biome_sabana_dorada_1796586191896.jpg',
    groundColor: '#362b17',
    groundAccent: '#46371e',
    foliageColor: '#5c4b23',
    sanctuaryColor: '#f59e0b',
    ambientGlow: 'rgba(245, 158, 11, 0.12)',
    speciesPool: ['jaguar', 'puma', 'flamenco', 'tortuga', 'cervatillo'],
  },
  valle: {
    id: 'valle',
    name: 'Valle Crepuscular',
    description: 'Riberas iluminadas por luciérnagas habitadas por carpinchos, lechuzas y fauna ribereña.',
    imagePath: '/src/assets/images/biome_valle_crepuscular_1796654367003.jpg',
    groundColor: '#10262b',
    groundAccent: '#16353b',
    foliageColor: '#214d52',
    sanctuaryColor: '#34d399',
    ambientGlow: 'rgba(52, 211, 153, 0.1)',
    speciesPool: ['carpincho', 'lechuza', 'tucan', 'tortuga', 'zorro', 'jaguar'],
  },
};

export const SPECIES_DATA: Record<AnimalSpecies, SpeciesInfo> = {
  cervatillo: {
    id: 'cervatillo',
    name: 'Cervatillo',
    speed: 66,
    radius: 19,
    points: 120,
    color: '#d99156',
    accentColor: '#fce7cf',
    bonusHint: 'Recarga tus habilidades al llegar al refugio',
  },
  zorro: {
    id: 'zorro',
    name: 'Zorro Andino',
    speed: 82,
    radius: 20,
    points: 140,
    color: '#e0642b',
    accentColor: '#fff3e6',
    bonusHint: 'Otorga agilidad extra durante 5 segundos',
  },
  tucan: {
    id: 'tucan',
    name: 'Tucán',
    speed: 74,
    radius: 17,
    points: 150,
    color: '#1e293b',
    accentColor: '#facc15',
    bonusHint: 'Recarga el Silbato (Q) al instante',
  },
  tortuga: {
    id: 'tortuga',
    name: 'Tortuga Gigante',
    speed: 42,
    radius: 20,
    points: 200,
    color: '#4d7c4f',
    accentColor: '#a3b18a',
    bonusHint: 'Activa Escudo amplio durante 5 segundos',
  },
  jaguar: {
    id: 'jaguar',
    name: 'Cachorro de Jaguar',
    speed: 88,
    radius: 21,
    points: 240,
    color: '#eab308',
    accentColor: '#422006',
    bonusHint: 'Gran puntaje y multiplica la racha x2',
  },
  oso_anteojos: {
    id: 'oso_anteojos',
    name: 'Oso de Anteojos',
    speed: 62,
    radius: 22,
    points: 210,
    color: '#57534e',
    accentColor: '#fde68a',
    bonusHint: 'Activa Escudo amplio durante 6 segundos',
  },
  colibri: {
    id: 'colibri',
    name: 'Colibrí Esmeralda',
    speed: 96,
    radius: 16,
    points: 160,
    color: '#10b981',
    accentColor: '#38bdf8',
    bonusHint: 'Recarga el Impulso al instante',
  },
  puma: {
    id: 'puma',
    name: 'Puma Dorado',
    speed: 90,
    radius: 21,
    points: 230,
    color: '#f59e0b',
    accentColor: '#fef3c7',
    bonusHint: 'Otorga agilidad extra durante 6 segundos',
  },
  flamenco: {
    id: 'flamenco',
    name: 'Flamenco Rosado',
    speed: 74,
    radius: 18,
    points: 175,
    color: '#fb7185',
    accentColor: '#ffe4e6',
    bonusHint: 'Recarga el Silbato (Q) al instante',
  },
  carpincho: {
    id: 'carpincho',
    name: 'Carpincho',
    speed: 64,
    radius: 21,
    points: 190,
    color: '#b45309',
    accentColor: '#fed7aa',
    bonusHint: 'Recupera +1 vida de fauna o suma puntos extra',
  },
  lechuza: {
    id: 'lechuza',
    name: 'Lechuza del Valle',
    speed: 84,
    radius: 18,
    points: 185,
    color: '#d97706',
    accentColor: '#fef9c3',
    bonusHint: 'Aturde brevemente a los cazadores al llegar al refugio',
  },
};

export interface WaveDefinition {
  wave: number;
  biome: BiomeId;
  targetRescues: number;
  maxPoachers: number;
  maxTraps: number;
  poacherSpawnInterval: number;
  animalSpawnInterval: number;
  speciesPool: AnimalSpecies[];
}

export const WAVE_DEFINITIONS: WaveDefinition[] = [
  {
    wave: 1,
    biome: 'bosque',
    targetRescues: 6,
    maxPoachers: 2,
    maxTraps: 1,
    poacherSpawnInterval: 5.5,
    animalSpawnInterval: 2.7,
    speciesPool: BIOMES.bosque.speciesPool,
  },
  {
    wave: 2,
    biome: 'bosque',
    targetRescues: 8,
    maxPoachers: 3,
    maxTraps: 2,
    poacherSpawnInterval: 4.6,
    animalSpawnInterval: 2.5,
    speciesPool: BIOMES.bosque.speciesPool,
  },
  {
    wave: 3,
    biome: 'sabana',
    targetRescues: 10,
    maxPoachers: 3,
    maxTraps: 3,
    poacherSpawnInterval: 3.9,
    animalSpawnInterval: 2.4,
    speciesPool: BIOMES.sabana.speciesPool,
  },
  {
    wave: 4,
    biome: 'sabana',
    targetRescues: 12,
    maxPoachers: 4,
    maxTraps: 4,
    poacherSpawnInterval: 3.3,
    animalSpawnInterval: 2.2,
    speciesPool: BIOMES.sabana.speciesPool,
  },
  {
    wave: 5,
    biome: 'valle',
    targetRescues: 14,
    maxPoachers: 5,
    maxTraps: 4,
    poacherSpawnInterval: 2.4,
    animalSpawnInterval: 2.1,
    speciesPool: BIOMES.valle.speciesPool,
  },
  {
    wave: 6,
    biome: 'valle',
    targetRescues: 16,
    maxPoachers: 5,
    maxTraps: 5,
    poacherSpawnInterval: 2.3,
    animalSpawnInterval: 2.0,
    speciesPool: BIOMES.valle.speciesPool,
  },
  {
    wave: 7,
    biome: 'bosque',
    targetRescues: 18,
    maxPoachers: 5,
    maxTraps: 5,
    poacherSpawnInterval: 2.2,
    animalSpawnInterval: 1.9,
    speciesPool: BIOMES.bosque.speciesPool,
  },
  {
    wave: 8,
    biome: 'bosque',
    targetRescues: 20,
    maxPoachers: 6,
    maxTraps: 5,
    poacherSpawnInterval: 2.1,
    animalSpawnInterval: 1.8,
    speciesPool: BIOMES.bosque.speciesPool,
  },
  {
    wave: 9,
    biome: 'sabana',
    targetRescues: 22,
    maxPoachers: 6,
    maxTraps: 5,
    poacherSpawnInterval: 2.0,
    animalSpawnInterval: 1.7,
    speciesPool: BIOMES.sabana.speciesPool,
  },
  {
    wave: 10,
    biome: 'sabana',
    targetRescues: 24,
    maxPoachers: 6,
    maxTraps: 5,
    poacherSpawnInterval: 1.9,
    animalSpawnInterval: 1.7,
    speciesPool: BIOMES.sabana.speciesPool,
  },
  {
    wave: 11,
    biome: 'valle',
    targetRescues: 26,
    maxPoachers: 7,
    maxTraps: 5,
    poacherSpawnInterval: 1.8,
    animalSpawnInterval: 1.6,
    speciesPool: BIOMES.valle.speciesPool,
  },
  {
    wave: 12,
    biome: 'valle',
    targetRescues: 28,
    maxPoachers: 7,
    maxTraps: 5,
    poacherSpawnInterval: 1.7,
    animalSpawnInterval: 1.6,
    speciesPool: BIOMES.valle.speciesPool,
  },
  {
    wave: 13,
    biome: 'bosque',
    targetRescues: 30,
    maxPoachers: 7,
    maxTraps: 5,
    poacherSpawnInterval: 1.6,
    animalSpawnInterval: 1.5,
    speciesPool: BIOMES.bosque.speciesPool,
  },
  {
    wave: 14,
    biome: 'sabana',
    targetRescues: 32,
    maxPoachers: 7,
    maxTraps: 5,
    poacherSpawnInterval: 1.5,
    animalSpawnInterval: 1.5,
    speciesPool: BIOMES.sabana.speciesPool,
  },
  {
    wave: 15,
    biome: 'valle',
    targetRescues: 35,
    maxPoachers: 7,
    maxTraps: 5,
    poacherSpawnInterval: 1.4,
    animalSpawnInterval: 1.4,
    speciesPool: BIOMES.valle.speciesPool,
  },
];

export const HIGH_SCORE_STORAGE_KEY = 'salvando_animalitos_high_score_v1';
export const TOTAL_SAVED_STORAGE_KEY = 'salvando_animalitos_total_saved_v1';
export const SELECTED_BIOME_STORAGE_KEY = 'salvando_animalitos_selected_biome_v1';

export interface BiomeOption {
  id: SelectedBiomeSetting;
  name: string;
  shortLabel: string;
  subtitle: string;
  emoji: string;
  color: string;
  accent: string;
}

export const BIOME_OPTIONS: BiomeOption[] = [
  {
    id: 'bosque',
    name: 'Bosque Nublado',
    shortLabel: 'Bosque',
    subtitle: 'Musgo, arroyos y niebla fresca',
    emoji: '🌲',
    color: '#10b981',
    accent: '#064e3b',
  },
  {
    id: 'sabana',
    name: 'Sabana Dorada',
    shortLabel: 'Sabana',
    subtitle: 'Praderas cálidas al atardecer',
    emoji: '🌅',
    color: '#f59e0b',
    accent: '#78350f',
  },
  {
    id: 'valle',
    name: 'Valle Crepuscular',
    shortLabel: 'Valle',
    subtitle: 'Riberas nocturnas con luciérnagas',
    emoji: '🌙',
    color: '#34d399',
    accent: '#065f46',
  },
  {
    id: 'auto',
    name: 'Automático por Salvatajes',
    shortLabel: 'Auto',
    subtitle: 'Avanza del bosque al valle según progresas',
    emoji: '✨',
    color: '#a78bfa',
    accent: '#3b0764',
  },
];
