import { STORAGE_KEYS } from './constants';
import type { BirdThemeId, DifficultyMode } from './types';

export type BestScoreMap = Record<DifficultyMode, number>;

const DEFAULT_BEST_SCORES: BestScoreMap = {
  santai: 0,
  klasik: 0,
  turbo: 0,
};

export function loadBestScores(): BestScoreMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.bestScores);
    if (!raw) return { ...DEFAULT_BEST_SCORES };
    const parsed = JSON.parse(raw) as Partial<BestScoreMap>;
    return {
      santai: Number.isFinite(parsed.santai) ? Math.max(0, Math.floor(parsed.santai!)) : 0,
      klasik: Number.isFinite(parsed.klasik) ? Math.max(0, Math.floor(parsed.klasik!)) : 0,
      turbo: Number.isFinite(parsed.turbo) ? Math.max(0, Math.floor(parsed.turbo!)) : 0,
    };
  } catch {
    return { ...DEFAULT_BEST_SCORES };
  }
}

export function saveBestScores(scores: BestScoreMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.bestScores, JSON.stringify(scores));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMutedPreference(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.muted, muted ? '1' : '0');
  } catch {
    // Ignore
  }
}

export function loadDifficultyPreference(): DifficultyMode {
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.difficulty);
    if (val === 'santai' || val === 'klasik' || val === 'turbo') {
      return val;
    }
  } catch {
    // Ignore
  }
  return 'klasik';
}

export function saveDifficultyPreference(mode: DifficultyMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.difficulty, mode);
  } catch {
    // Ignore
  }
}

export function loadBirdThemePreference(): BirdThemeId {
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.birdTheme);
    if (val === 'aura' || val === 'kuning' || val === 'merah' || val === 'biru') {
      return val;
    }
  } catch {
    // Ignore
  }
  return 'aura';
}

export function saveBirdThemePreference(theme: BirdThemeId): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.birdTheme, theme);
  } catch {
    // Ignore
  }
}
