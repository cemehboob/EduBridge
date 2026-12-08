import React from 'react';

interface EarlyYearsMascotProps {
  mood?: 'idle' | 'happy' | 'encouraging' | 'celebrating';
  reducedMotion?: boolean;
  size?: 'sm' | 'md' | 'lg';
  message?: string;
}

/**
 * Original EduBridge Preschool Mascot: Pip the Friendly Owl
 */
export const EarlyYearsMascot: React.FC<EarlyYearsMascotProps> = ({
  mood = 'idle',
  reducedMotion = false,
  size = 'md',
  message
}) => {
  const dim = size === 'sm' ? 'w-14 h-14' : size === 'lg' ? 'w-24 h-24' : 'w-20 h-20';
  const bounceClass = !reducedMotion && mood === 'celebrating' ? 'animate-bounce' : '';

  return (
    <div className="flex items-center gap-3">
      <div className={`${dim} shrink-0 ${bounceClass}`} aria-hidden="true">
        <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-sm">
          {/* Body */}
          <ellipse cx="60" cy="68" rx="38" ry="40" fill="#8B5CF6" />
          {/* Belly */}
          <ellipse cx="60" cy="78" rx="24" ry="25" fill="#EDE9FE" />
          {/* Ear tufts */}
          <polygon points="28,36 36,18 46,32" fill="#7C3AED" />
          <polygon points="92,36 84,18 74,32" fill="#7C3AED" />
          {/* Eye patches */}
          <circle cx="44" cy="52" r="14" fill="#FFFFFF" />
          <circle cx="76" cy="52" r="14" fill="#FFFFFF" />
          {/* Pupils */}
          <circle cx="45" cy="52" r="6" fill="#1E1B4B" />
          <circle cx="75" cy="52" r="6" fill="#1E1B4B" />
          <circle cx="47" cy="50" r="2" fill="#FFFFFF" />
          <circle cx="77" cy="50" r="2" fill="#FFFFFF" />
          {/* Rosy cheeks */}
          <circle cx="32" cy="64" r="5" fill="#F9A8D4" opacity="0.8" />
          <circle cx="88" cy="64" r="5" fill="#F9A8D4" opacity="0.8" />
          {/* Beak */}
          <polygon points="54,58 66,58 60,67" fill="#F59E0B" />
          {/* Smile / Happy arc */}
          {mood === 'celebrating' || mood === 'happy' ? (
            <path d="M 52 72 Q 60 80 68 72" stroke="#6D28D9" strokeWidth="3" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M 54 73 Q 60 77 66 73" stroke="#6D28D9" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          )}
          {/* Wings */}
          <ellipse
            cx="22"
            cy={mood === 'celebrating' ? '56' : '68'}
            rx="10"
            ry="18"
            fill="#7C3AED"
            transform={mood === 'celebrating' ? 'rotate(-25 22 56)' : 'rotate(10 22 68)'}
          />
          <ellipse
            cx="98"
            cy={mood === 'celebrating' ? '56' : '68'}
            rx="10"
            ry="18"
            fill="#7C3AED"
            transform={mood === 'celebrating' ? 'rotate(25 98 56)' : 'rotate(-10 98 68)'}
          />
          {/* Little feet */}
          <ellipse cx="47" cy="108" rx="8" ry="4" fill="#F59E0B" />
          <ellipse cx="73" cy="108" rx="8" ry="4" fill="#F59E0B" />
        </svg>
      </div>
      {message && (
        <div className="bg-white/95 border-2 border-violet-200 rounded-2xl px-4 py-2.5 shadow-xs max-w-md">
          <p className="text-sm sm:text-base font-extrabold text-violet-950 leading-snug">{message}</p>
        </div>
      )}
    </div>
  );
};
