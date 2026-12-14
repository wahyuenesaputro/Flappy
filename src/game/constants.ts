import type { BirdPalette, BirdThemeId, DifficultyConfig, DifficultyMode, MedalTier } from './types';

export const WORLD_HEIGHT = 640;
export const GROUND_HEIGHT = 96;
export const PLAYABLE_HEIGHT = WORLD_HEIGHT - GROUND_HEIGHT; // 544
export const PIPE_WIDTH = 66;
export const PIPE_RIM_HEIGHT = 26;
export const BIRD_HITBOX_RADIUS = 14;
export const MAX_DELTA_TIME = 0.05;
export const DYING_BEAT_DURATION = 0.48;

export const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  santai: {
    id: 'santai',
    label: 'Santai',
    description: 'Celah lebar & kecepatan stabil',
    gravity: 1120,
    flapVelocity: -360,
    baseSpeed: 175,
    maxSpeed: 225,
    pipeGap: 164,
    minPipeGap: 142,
    pipeSpacing: 270,
  },
  klasik: {
    id: 'klasik',
    label: 'Klasik',
    description: 'Ritme arcade seimbang',
    gravity: 1320,
    flapVelocity: -395,
    baseSpeed: 205,
    maxSpeed: 275,
    pipeGap: 142,
    minPipeGap: 118,
    pipeSpacing: 245,
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo',
    description: 'Cepat & menantang',
    gravity: 1500,
    flapVelocity: -425,
    baseSpeed: 245,
    maxSpeed: 325,
    pipeGap: 132,
    minPipeGap: 108,
    pipeSpacing: 225,
  },
};

export const BIRD_PALETTES: Record<BirdThemeId, BirdPalette> = {
  aura: {
    id: 'aura',
    label: 'Aura Bos',
    body: '#2563EB',
    belly: '#FACC15',
    wing: '#FDE047',
    outline: '#1E1B18',
    beakTop: '#FB923C',
    beakBottom: '#EA580C',
  },
  kuning: {
    id: 'kuning',
    label: 'Kuning Mentari',
    body: '#FACC15',
    belly: '#FEF08A',
    wing: '#FFFBEB',
    outline: '#3B232E',
    beakTop: '#FB923C',
    beakBottom: '#EA580C',
  },
  merah: {
    id: 'merah',
    label: 'Merah Senja',
    body: '#F43F5E',
    belly: '#FECDD3',
    wing: '#FFF1F2',
    outline: '#3B232E',
    beakTop: '#FBBF24',
    beakBottom: '#D97706',
  },
  biru: {
    id: 'biru',
    label: 'Biru Langit',
    body: '#38BDF8',
    belly: '#BAE6FD',
    wing: '#F0F9FF',
    outline: '#3B232E',
    beakTop: '#FB923C',
    beakBottom: '#EA580C',
  },
};

export const MEDAL_INFO: Record<
  MedalTier,
  { label: string; minScore: number; primary: string; rim: string; ribbon: string }
> = {
  none: {
    label: 'Belum Ada',
    minScore: 0,
    primary: '#D6CFC2',
    rim: '#A89F91',
    ribbon: '#94A3B8',
  },
  bronze: {
    label: 'Perunggu',
    minScore: 10,
    primary: '#D97706',
    rim: '#92400E',
    ribbon: '#DC2626',
  },
  silver: {
    label: 'Perak',
    minScore: 20,
    primary: '#E2E8F0',
    rim: '#64748B',
    ribbon: '#2563EB',
  },
  gold: {
    label: 'Emas',
    minScore: 35,
    primary: '#FBBF24',
    rim: '#B45309',
    ribbon: '#DC2626',
  },
  platinum: {
    label: 'Platinum',
    minScore: 50,
    primary: '#A5F3FC',
    rim: '#0284C7',
    ribbon: '#7C3AED',
  },
};

export const STORAGE_KEYS = {
  bestScores: 'flappy_sky_best_scores_v1',
  muted: 'flappy_sky_muted_v1',
  difficulty: 'flappy_sky_difficulty_v1',
  birdTheme: 'flappy_sky_bird_theme_v1',
};
