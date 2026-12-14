export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type DifficultyMode = 'santai' | 'klasik' | 'turbo';

export type BirdThemeId = 'aura' | 'kuning' | 'merah' | 'biru';

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  description: string;
  gravity: number;
  flapVelocity: number;
  baseSpeed: number;
  maxSpeed: number;
  pipeGap: number;
  minPipeGap: number;
  pipeSpacing: number;
}

export interface BirdPalette {
  id: BirdThemeId;
  label: string;
  body: string;
  belly: string;
  wing: string;
  outline: string;
  beakTop: string;
  beakBottom: string;
}

export interface BirdState {
  x: number;
  y: number;
  vy: number;
  radius: number;
  rotation: number;
  flapTimer: number;
  scaleX: number;
  scaleY: number;
  hitFlash: number;
  wingPhase: number;
}

export interface PipePair {
  id: number;
  x: number;
  width: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
  /** Optional gentle vertical bobbing at higher scores in Klasik/Turbo */
  oscillateAmp: number;
  oscillateSpeed: number;
  oscillatePhase: number;
  baseGapY: number;
}

export interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'feather' | 'spark' | 'dust';
}

export interface CloudItem {
  x: number;
  y: number;
  scale: number;
  speedFactor: number;
}

export interface GameSnapshot {
  state: GameState;
  awaitingFirstFlap: boolean;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  medal: MedalTier;
  difficulty: DifficultyMode;
  birdTheme: BirdThemeId;
  pipesCleared: number;
  runDuration: number;
}

export interface SimulationState {
  phase: GameState;
  awaitingFirstFlap: boolean;
  dying: boolean;
  dyingTimer: number;
  hitstopTimer: number;
  trauma: number;
  worldWidth: number;
  worldHeight: number;
  groundHeight: number;
  playableHeight: number;
  score: number;
  pipesCleared: number;
  runDuration: number;
  isNewRecord: boolean;
  difficulty: DifficultyMode;
  birdTheme: BirdThemeId;
  bird: BirdState;
  pipes: PipePair[];
  nextPipeId: number;
  groundOffset: number;
  skyElapsed: number;
  dayCycleBlend: number;
  clouds: CloudItem[];
}
