import { DIFFICULTY_CONFIGS } from '../game/constants';
import type { DifficultyMode } from '../game/types';

interface GameHudProps {
  score: number;
  bestScore: number;
  difficulty: DifficultyMode;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function GameHud({
  score,
  bestScore,
  difficulty,
  muted,
  onToggleMute,
  onPause,
}: GameHudProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      <div className="flex items-start justify-between w-full">
        {/* Top-Left Compact Best Score Cluster */}
        <div className="flex flex-col items-start">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFFDF5] hud-stroke-sm">
            Rekor · {DIFFICULTY_CONFIGS[difficulty].label}
          </span>
          <span
            data-testid="hud-best"
            className="font-display text-2xl sm:text-3xl font-bold leading-none text-[#FEF08A] hud-stroke-sm tabular-nums"
          >
            {bestScore}
          </span>
        </div>

        {/* Top-Center Live Score */}
        <div className="flex flex-col items-center -mt-1">
          <div
            data-testid="hud-score"
            aria-label={`Skor ${score}`}
            className="font-display text-5xl sm:text-6xl font-bold leading-none text-[#FFFDF5] hud-stroke tabular-nums"
          >
            {score}
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            title={muted ? 'Nyalakan suara (M)' : 'Bisukan suara (M)'}
            className="arcade-btn-secondary flex items-center justify-center w-10 h-10 rounded-xl cursor-pointer"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Jeda permainan"
            title="Jeda (P / Esc)"
            className="arcade-btn-secondary flex items-center justify-center w-10 h-10 rounded-xl cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
              <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
