import type { MedalTier } from '../game/types';
import { MEDAL_INFO } from '../game/constants';

interface MedalBadgeProps {
  tier: MedalTier;
}

export function MedalBadge({ tier }: MedalBadgeProps) {
  const info = MEDAL_INFO[tier];

  if (tier === 'none') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <svg
          viewBox="0 0 72 72"
          className="w-16 h-16"
          aria-hidden="true"
        >
          <circle
            cx="36"
            cy="38"
            r="24"
            fill="#E7DEC8"
            stroke="#B6A88A"
            strokeWidth="3"
            strokeDasharray="5 4"
          />
          <circle cx="36" cy="38" r="15" fill="#DDD2B8" />
        </svg>
        <span className="text-xs font-semibold text-[#7A6351]">Belum Ada Medali</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 72 76" className="w-16 h-16" aria-hidden="true">
        {/* Ribbon */}
        <path
          d="M24 6 L33 6 L36 24 L27 24 Z"
          fill={info.ribbon}
          stroke="#3B232E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M48 6 L39 6 L36 24 L45 24 Z"
          fill={info.ribbon}
          stroke="#3B232E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Outer Coin */}
        <circle
          cx="36"
          cy="44"
          r="24"
          fill={info.primary}
          stroke="#3B232E"
          strokeWidth="3"
        />
        {/* Inner Ring */}
        <circle
          cx="36"
          cy="44"
          r="17"
          fill="none"
          stroke={info.rim}
          strokeWidth="2.5"
        />
        {/* Star Emblem */}
        <path
          d="M36 31 L39.4 38.6 L47.6 39.5 L41.4 45 L43.2 53 L36 48.8 L28.8 53 L30.6 45 L24.4 39.5 L32.6 38.6 Z"
          fill="#FFFDF5"
          stroke={info.rim}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Top Glint */}
        <circle cx="27" cy="34" r="2.6" fill="#FFFFFF" opacity="0.85" />
      </svg>
      <span className="text-xs font-bold text-[#3B232E]">Medali {info.label}</span>
    </div>
  );
}
