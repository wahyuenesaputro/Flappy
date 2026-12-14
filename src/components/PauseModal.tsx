interface PauseModalProps {
  score: number;
  bestScore: number;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  score,
  bestScore,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#1E141A]/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="arcade-card rounded-2xl w-full max-w-[340px] p-6 flex flex-col gap-5 text-center">
        <div>
          <h2 id="pause-title" className="font-display text-3xl font-bold text-[#3B232E]">
            Permainan Dijeda
          </h2>
          <p className="text-xs font-semibold text-[#7A6351] mt-1">
            Tekan P atau Esc untuk melanjutkan
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F3E9D2] border-2 border-[#D4C39D]">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6351]">
              Skor
            </div>
            <div className="font-display text-3xl font-bold text-[#3B232E] tabular-nums">
              {score}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6351]">
              Rekor
            </div>
            <div className="font-display text-3xl font-bold text-[#B45309] tabular-nums">
              {bestScore}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="arcade-btn-primary w-full min-h-[46px] rounded-xl font-display text-lg font-bold cursor-pointer whitespace-nowrap"
          >
            Lanjutkan
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="arcade-btn-secondary min-h-[42px] rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              Ulangi
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="arcade-btn-secondary min-h-[42px] rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              Menu Utama
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
