import React from 'react';
import type { FighterProfile } from '../game/types';

interface FighterPortraitProps {
  fighter: FighterProfile;
  className?: string;
}

export const FighterPortrait: React.FC<FighterPortraitProps> = ({ fighter, className = '' }) => {
  const id = `fp-${fighter.id}`;
  const isBold = fighter.shoulderScale > 1.1;
  const shoulderW = isBold ? 92 : fighter.isFemale ? 68 : 80;
  const shoulderX = (120 - shoulderW) / 2;

  return (
    <svg
      viewBox="0 0 120 132"
      className={`block w-full h-full select-none ${className}`}
      role="img"
      aria-label={`${fighter.name} portrait`}
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fighter.accentColor} stopOpacity="0.28" />
          <stop offset="55%" stopColor="#121E36" />
          <stop offset="100%" stopColor="#070C18" />
        </linearGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="38%" r="48%">
          <stop offset="0%" stopColor={fighter.accentColor} stopOpacity="0.45" />
          <stop offset="100%" stopColor={fighter.accentColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={fighter.skinTone} />
          <stop offset="100%" stopColor={fighter.skinDark} />
        </linearGradient>
      </defs>

      {/* Backdrop */}
      <rect width="120" height="132" fill={`url(#${id}-bg)`} />
      <circle cx="60" cy="48" r="46" fill={`url(#${id}-halo)`} />

      {/* Subtle geometric arch motif */}
      <path
        d="M14 132 V62 Q60 10 106 62 V132"
        fill="none"
        stroke={fighter.accentColor}
        strokeOpacity="0.2"
        strokeWidth="1.2"
      />

      {/* Hair behind head (ponytail / topknot) */}
      {fighter.hairStyle === 'ponytail' && (
        <path
          d="M72 32 Q98 38 94 74 Q86 64 78 52 Z"
          fill={fighter.hairColor}
        />
      )}
      {fighter.hairStyle === 'topknot' && (
        <circle cx="60" cy="18" r="9.5" fill={fighter.hairColor} />
      )}

      {/* Shoulders & Outfit */}
      <path
        d={`M${shoulderX} 132 L${shoulderX + 4} 96 Q60 80 ${shoulderX + shoulderW - 4} 96 L${shoulderX + shoulderW} 132 Z`}
        fill={
          fighter.outfitType === 'kushti' || fighter.outfitType === 'colosseum_champion'
            ? `url(#${id}-skin)`
            : fighter.primaryColor
        }
      />

      {/* Collar / trim details */}
      {fighter.outfitType === 'gi' || fighter.outfitType === 'dobok' ? (
        <path
          d="M46 90 L60 116 L74 90"
          fill="none"
          stroke={fighter.outfitType === 'dobok' ? fighter.accentColor : fighter.secondaryColor}
          strokeWidth="4.5"
        />
      ) : fighter.outfitType === 'kungfu' ? (
        <>
          <path d="M60 90 L60 132" stroke={fighter.accentColor} strokeWidth="2.5" />
          <path d="M51 94 L69 94" stroke={fighter.accentColor} strokeWidth="2.5" />
        </>
      ) : fighter.outfitType === 'colosseum_champion' ? (
        <>
          <path d="M40 116 Q60 124 80 116" fill="none" stroke={fighter.skinDark} strokeWidth="2.2" />
          <path d="M60 100 L60 132" stroke={fighter.skinDark} strokeWidth="1.6" strokeOpacity="0.65" />
          <rect x="38" y="122" width="12" height="10" rx="2" fill="#B8231C" />
          <rect x="70" y="122" width="12" height="10" rx="2" fill="#B8231C" />
        </>
      ) : fighter.outfitType === 'kushti' ? (
        <path
          d={`M${shoulderX + 6} 118 Q60 128 ${shoulderX + shoulderW - 6} 118 L${shoulderX + shoulderW} 132 L${shoulderX} 132 Z`}
          fill={fighter.primaryColor}
        />
      ) : (
        <path
          d="M42 93 Q60 107 78 93"
          fill="none"
          stroke={fighter.accentColor}
          strokeWidth="2.5"
        />
      )}

      {/* Necklace / Mala */}
      {fighter.hasNecklace && (
        <path
          d="M45 92 Q60 112 75 92"
          fill="none"
          stroke="#D4A037"
          strokeWidth="2.6"
          strokeDasharray="3 2"
        />
      )}

      {/* Neck */}
      <rect x="49" y="72" width="22" height="24" rx="8" fill={fighter.skinDark} />

      {/* Head shape */}
      <ellipse
        cx="60"
        cy="54"
        rx={isBold ? 23.5 : fighter.isFemale ? 20 : 21.5}
        ry={fighter.isFemale ? 25 : 26}
        fill={`url(#${id}-skin)`}
      />

      {/* Ears */}
      <ellipse cx={isBold ? 35 : 37} cy="56" rx="4" ry="7" fill={fighter.skinDark} />
      <ellipse cx={isBold ? 85 : 83} cy="56" rx="4" ry="7" fill={fighter.skinDark} />

      {/* Eyes & Brows */}
      <path d="M45 48 L56 50.5" stroke={fighter.hairColor} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M75 48 L64 50.5" stroke={fighter.hairColor} strokeWidth="2.8" strokeLinecap="round" />
      <ellipse cx="51" cy="54" rx="3.1" ry="2.2" fill="#F8F5F0" />
      <ellipse cx="69" cy="54" rx="3.1" ry="2.2" fill="#F8F5F0" />
      <circle cx="51.2" cy="54" r="1.5" fill="#171210" />
      <circle cx="68.8" cy="54" r="1.5" fill="#171210" />

      {/* Nose */}
      <path
        d="M60 54 L57.5 64 L62.5 64"
        fill="none"
        stroke={fighter.skinDark}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Facial hair */}
      {fighter.facialHair === 'full_beard' && (
        <path
          d="M40 60 Q42 82 60 83 Q78 82 80 60 Q74 68 60 68 Q46 68 40 60 Z"
          fill={fighter.hairColor}
        />
      )}
      {fighter.facialHair === 'stubble' && (
        <path
          d="M41 64 Q44 80 60 81 Q76 80 79 64 Q73 72 60 72 Q47 72 41 64 Z"
          fill={fighter.hairColor}
          fillOpacity="0.34"
        />
      )}
      {fighter.facialHair === 'goatee' && (
        <path d="M51 71 Q60 86 69 71 Q60 74 51 71 Z" fill={fighter.hairColor} />
      )}
      {fighter.facialHair === 'mustache' && (
        <path
          d="M44 68 Q52 63 60 66 Q68 63 76 68 Q71 73 60 69 Q49 73 44 68 Z"
          fill={fighter.hairColor}
        />
      )}

      {/* Mouth */}
      <path
        d="M53 70 Q60 72.5 67 70"
        fill="none"
        stroke="#4A2B1D"
        strokeWidth="1.9"
        strokeLinecap="round"
      />

      {/* Hairstyles */}
      {fighter.hairStyle === 'fade' && (
        <path d="M38 46 Q40 24 60 23 Q80 24 82 46 Q74 36 60 36 Q46 36 38 46 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'buzz' && (
        <path d="M39 45 Q42 27 60 26 Q78 27 81 45 Q72 37 60 37 Q48 37 39 45 Z" fill={fighter.hairColor} fillOpacity="0.88" />
      )}
      {fighter.hairStyle === 'sidepart' && (
        <path d="M37 48 Q38 22 62 22 Q82 23 83 47 Q72 34 55 37 Q44 38 37 48 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'spiky' && (
        <path d="M38 46 L42 24 L51 31 L60 18 L69 30 L78 22 L82 46 Q72 36 60 36 Q48 36 38 46 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'undercut' && (
        <path d="M39 45 Q44 20 68 23 Q84 26 82 44 Q72 32 54 34 Q44 35 39 45 Z" fill={fighter.hairColor} />
      )}
      {(fighter.hairStyle === 'topknot' || fighter.hairStyle === 'ponytail') && (
        <path d="M39 46 Q41 25 60 25 Q79 25 81 46 Q70 35 60 35 Q50 35 39 46 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'crop' && (
        <path d="M38 47 Q42 24 60 24 Q78 24 82 47 Q71 38 60 38 Q49 38 38 47 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'thick_swept' && (
        <path d="M35 48 Q37 21 60 20 Q83 21 85 48 Q75 34 60 33 Q45 34 35 48 Z" fill={fighter.hairColor} />
      )}
      {fighter.hairStyle === 'bandanna' && (
        <>
          <path d="M38 46 Q40 24 60 24 Q80 24 82 46 Z" fill={fighter.hairColor} />
          <path d="M36 36 Q60 31 84 36 L83 45 Q60 40 37 45 Z" fill={fighter.accentColor} />
          <path d="M82 39 L95 44 L91 52 L80 44 Z" fill={fighter.accentColor} />
        </>
      )}

      {/* Headband for Master / Agni */}
      {fighter.hasHeadband && (
        <path
          d="M36 39 Q60 35 84 39 L84 44 Q60 40 36 44 Z"
          fill={fighter.accentColor}
        />
      )}

      {/* Bottom edge scrim */}
      <rect y="102" width="120" height="30" fill="url(#fp-scrim)" fillOpacity="0" />
    </svg>
  );
};
