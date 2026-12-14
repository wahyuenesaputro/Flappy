import { DIFFICULTY_CONFIGS } from '../game/constants';
import type { GameSnapshot } from '../game/types';
import { MedalBadge } from './MedalBadge';

interface GameOverModalProps {
  snapshot: GameSnapshot;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export function GameOverModal({ snapshot, onPlayAgain, onTitle }: GameOverModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#1E141A]/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="arcade-card rounded-2xl w-full max-w-[380px] p-6 flex flex-col gap-5">
        <div className="text-center">
          <h2 id="gameover-title" className="font-display text-3xl font-bold text-[#3B232E]">
            Permainan Selesai
          </h2>
          <p className="text-xs font-semibold text-[#7A6351] mt-1">
            Mode {DIFFICULTY_CONFIGS[snapshot.difficulty].label}
            <span aria-hidden="true"> · </span>
            {snapshot.pipesCleared} pipa terlewati
            <span aria-hidden="true"> · </span>
            {Math.round(snapshot.runDuration)} detik
          </p>
        </div>

        {/* Scorecard Board */}
        <div className="grid grid-cols-[auto_1px_1fr] items-center gap-4 p-4 rounded-xl bg-[#F3E9D2] border-2 border-[#D4C39D]">
          <div className="flex items-center justify-center px-1">
            <MedalBadge tier={snapshot.medal} />
          </div>

          <div className="w-px self-stretch bg-[#D4C39D]" aria-hidden="true" />

          <div className="flex flex-col gap-3 pl-1">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6351]">
                Skor Akhir
              </div>
              <div
                data-testid="gameover-score"
                className="font-display text-4xl font-bold leading-none text-[#3B232E] tabular-nums mt-0.5"
              >
                {snapshot.score}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A6351]">
                  Rekor Terbaik
                </span>
                {snapshot.isNewRecord && (
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#DC2626]">
                    Rekor Baru!
                  </span>
                )}
              </div>
              <div
                data-testid="gameover-best"
                className="font-display text-2xl font-bold leading-none text-[#B45309] tabular-nums mt-0.5"
              >
                {snapshot.bestScore}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAgain();
            }}
            className="arcade-btn-primary w-full min-h-[48px] rounded-xl font-display text-xl font-bold cursor-pointer whitespace-nowrap"
          >
            Main Lagi
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="arcade-btn-secondary w-full min-h-[42px] rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
          >
            Menu Utama
          </button>
        </div>
      </div>
    </div>
  );
}
