import { BIRD_PALETTES, DIFFICULTY_CONFIGS } from '../game/constants';
import type { BirdThemeId, DifficultyMode } from '../game/types';

interface TitleOverlayProps {
  difficulty: DifficultyMode;
  birdTheme: BirdThemeId;
  bestScore: number;
  muted: boolean;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onSelectBirdTheme: (theme: BirdThemeId) => void;
  onToggleMute: () => void;
  onStart: () => void;
}

const MODES: DifficultyMode[] = ['santai', 'klasik', 'turbo'];
const BIRDS: BirdThemeId[] = ['aura', 'kuning', 'merah', 'biru'];

export function TitleOverlay({
  difficulty,
  birdTheme,
  bestScore,
  muted,
  onSelectDifficulty,
  onSelectBirdTheme,
  onToggleMute,
  onStart,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between px-4 py-5 sm:px-8 sm:py-6">
      {/* Top Row: Mute utility + Best Score */}
      <div className="flex items-start justify-between w-full">
        <div className="arcade-card rounded-xl px-3.5 py-2 pointer-events-auto">
          <div className="text-[11px] font-bold tracking-wider uppercase text-[#7A6351]">
            Rekor {DIFFICULTY_CONFIGS[difficulty].label}
          </div>
          <div className="font-display text-2xl font-bold leading-none text-[#3B232E] tabular-nums mt-0.5">
            {bestScore}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
          title={muted ? 'Nyalakan suara (M)' : 'Bisukan suara (M)'}
          className="arcade-btn-secondary pointer-events-auto flex items-center justify-center w-11 h-11 rounded-xl cursor-pointer"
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
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>

      {/* Upper Sky Title Lockup (keeps middle sky clear for hovering bird) */}
      <div className="flex flex-col items-center text-center mt-2 sm:-mt-4">
        <svg
          viewBox="0 0 420 112"
          className="w-full max-w-[340px] sm:max-w-[430px] h-auto drop-shadow-[0_4px_0_rgba(59,35,46,0.22)]"
          role="img"
          aria-label="Flappy Sky"
        >
          {/* Decorative wing crest left */}
          <path
            d="M42 46 C18 32, 16 62, 40 60 C24 72, 34 84, 56 72"
            fill="#FFF8E7"
            stroke="#3B232E"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Decorative wing crest right */}
          <path
            d="M378 46 C402 32, 404 62, 380 60 C396 72, 386 84, 364 72"
            fill="#FFF8E7"
            stroke="#3B232E"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="210"
            y="62"
            textAnchor="middle"
            fontFamily="'Fredoka', sans-serif"
            fontWeight="700"
            fontSize="50"
            fill="#FFFDF5"
            stroke="#3B232E"
            strokeWidth="10"
            paintOrder="stroke fill"
            letterSpacing="1"
          >
            FLAPPY SKY
          </text>
          <text
            x="210"
            y="95"
            textAnchor="middle"
            fontFamily="'Plus Jakarta Sans', sans-serif"
            fontWeight="700"
            fontSize="15"
            fill="#FEF08A"
            stroke="#3B232E"
            strokeWidth="5"
            paintOrder="stroke fill"
            letterSpacing="2.2"
          >
            TERBANG MELINTASI CAKRAWALA
          </text>
        </svg>
      </div>

      {/* Spacer for center hovering bird */}
      <div className="flex-1 min-h-[64px]" aria-hidden="true" />

      {/* Lower Action Plaque + Control Hint */}
      <div className="flex flex-col items-center gap-3.5 mb-2">
        <div className="arcade-card rounded-2xl p-4 sm:p-5 w-full max-w-[390px] pointer-events-auto flex flex-col gap-3.5">
          {/* Difficulty Selector */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#5C4636]">
              <span className="whitespace-nowrap">Mode Permainan</span>
              <span className="font-semibold text-[#7A6351] truncate">
                {DIFFICULTY_CONFIGS[difficulty].description}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#EFE4CA] border-2 border-[#D4C39D]">
              {MODES.map((mode) => {
                const active = difficulty === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectDifficulty(mode);
                    }}
                    className={`min-h-[40px] px-2 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#3B232E] text-[#FFFDF5] shadow-sm'
                        : 'text-[#5C4636] hover:bg-[#E5D6B5]'
                    }`}
                  >
                    {DIFFICULTY_CONFIGS[mode].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Character Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#5C4636] whitespace-nowrap">
              Karakter
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {BIRDS.map((id) => {
                const palette = BIRD_PALETTES[id];
                const active = birdTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Pilih karakter ${palette.label}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectBirdTheme(id);
                    }}
                    className={`flex items-center justify-center gap-1 min-h-[40px] px-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border-2 transition-transform ${
                      active
                        ? 'border-[#3B232E] bg-[#FEF3C7] text-[#3B232E]'
                        : 'border-transparent bg-[#EFE4CA] text-[#5C4636] hover:bg-[#E5D6B5]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-[#3B232E] shrink-0"
                      style={{ backgroundColor: palette.body }}
                      aria-hidden="true"
                    />
                    <span>{palette.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Start CTA */}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="arcade-btn-primary w-full min-h-[48px] rounded-xl font-display text-xl font-bold tracking-wide cursor-pointer whitespace-nowrap"
          >
            Mulai Main
          </button>
        </div>

        {/* Single Flat Control Hint Line */}
        <p className="text-xs sm:text-sm font-bold text-[#3B232E] text-center whitespace-nowrap tracking-wide">
          Spasi / Klik Terbang · P / Esc Jeda · M Suara
        </p>
      </div>
    </div>
  );
}
