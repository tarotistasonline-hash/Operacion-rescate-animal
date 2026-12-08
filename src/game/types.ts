export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER'
  | 'VICTORY';

export type DifficultyId = 'novato' | 'protector' | 'leyenda';

export type BiomeId = 'bosque' | 'sabana' | 'valle';

export type SelectedBiomeSetting = 'auto' | BiomeId;

export type AnimalSpecies =
  | 'cervatillo'
  | 'zorro'
  | 'tucan'
  | 'tortuga'
  | 'jaguar'
  | 'oso_anteojos'
  | 'colibri'
  | 'puma'
  | 'flamenco'
  | 'carpincho'
  | 'lechuza';

export type PoacherArchetype = 'sniper' | 'spread' | 'stalker';

export type AggressorActionMode = 'aprehender' | 'eliminar';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  maxLives: number;
  bulletSpeedMultiplier: number;
  aimDurationMultiplier: number;
  scoreMultiplier: number;
}

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  description: string;
  imagePath: string;
  groundColor: string;
  groundAccent: string;
  foliageColor: string;
  sanctuaryColor: string;
  ambientGlow: string;
  speciesPool: AnimalSpecies[];
}

export interface SpeciesInfo {
  id: AnimalSpecies;
  name: string;
  speed: number;
  radius: number;
  points: number;
  color: string;
  accentColor: string;
  bonusHint: string;
}

export interface WaveStats {
  wave: number;
  biome: BiomeId;
  rescued: number;
  target: number;
  blockedBullets: number;
  perfectBlocks: number;
  poachersDisarmed: number;
  detainedCount: number;
  eliminatedCount: number;
  policeHandedOver: number;
  trapsDisarmed: number;
  lostAnimals: number;
  score: number;
}

export interface RunSummary {
  score: number;
  highScore: number;
  totalRescued: number;
  totalBlocked: number;
  totalPerfectBlocks: number;
  totalDisarmed: number;
  totalDetained: number;
  totalEliminated: number;
  totalPoliceHandedOver: number;
  totalTrapsDisarmed: number;
  waveReached: number;
  isNewRecord: boolean;
  victory: boolean;
  rescuedBySpecies: Record<AnimalSpecies, number>;
}

export interface HudSnapshot {
  score: number;
  wave: number;
  biome: BiomeId;
  rescuedInWave: number;
  waveTarget: number;
  totalRescued: number;
  lives: number;
  maxLives: number;
  followingCount: number;
  maxFollowCapacity: number;
  dashCooldownRatio: number; // 0 = ready, 1 = just used
  whistleCooldownRatio: number; // 0 = ready, 1 = just used
  shieldActive: boolean;
  wideShieldTimer: number;
  speedBoostTimer: number;
  combo: number;
  activePoachers: number;
  captureReadyPoachers: number;
  activeTraps: number;
  detainedCount: number;
  eliminatedCount: number;
  escortedAggressors: number;
  penWaitingCount: number;
  policeEta: number | null;
  selectedBiomeSetting?: SelectedBiomeSetting;
}
