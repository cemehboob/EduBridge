import React, { useState, useEffect } from 'react';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';

interface EarlyYearsMascotProps {
  mood?: 'idle' | 'happy' | 'encouraging' | 'celebrating';
  reducedMotion?: boolean;
  size?: 'sm' | 'md' | 'lg';
  message?: string;
  isSpeaking?: boolean;
  isFlying?: boolean;
  onTapOwl?: () => void;
}

/**
 * Original EduBridge Preschool Mascot: Bridgie the Friendly Owl
 * Features real-time speaking beak/sound-wave animation and touch-to-fly wing animation.
 */
export const EarlyYearsMascot: React.FC<EarlyYearsMascotProps> = ({
  mood = 'idle',
  reducedMotion = false,
  size = 'md',
  message,
  isSpeaking: isSpeakingProp,
  isFlying = false,
  onTapOwl
}) => {
  const [audioSpeaking, setAudioSpeaking] = useState(false);
  const [beakOpen, setBeakOpen] = useState(false);

  useEffect(() => {
    return earlyYearsAudio.subscribeSpeaking(setAudioSpeaking);
  }, []);

  const speaking = isSpeakingProp !== undefined ? isSpeakingProp : audioSpeaking;

  useEffect(() => {
    if (!speaking) {
      setBeakOpen(false);
      return;
    }
    const timer = setInterval(() => {
      setBeakOpen((prev) => !prev);
    }, 170);
    return () => clearInterval(timer);
  }, [speaking]);

  const dim = size === 'sm' ? 'w-16 h-16' : size === 'lg' ? 'w-24 h-24' : 'w-20 h-20';
  const motionClass = reducedMotion
    ? ''
    : isFlying
      ? '-translate-y-2 scale-110 transition-transform duration-300'
      : mood === 'celebrating'
        ? 'animate-bounce'
        : speaking
          ? 'scale-105 transition-transform duration-200'
          : 'transition-transform duration-300';

  const owlSvg = (
    <div className={`relative ${dim} shrink-0 ${motionClass}`}>
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-sm">
        {/* Speaking Sound Waves */}
        {speaking && (
          <g stroke="#7C3AED" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity={beakOpen ? '0.95' : '0.45'}>
            <path d="M 104 42 Q 112 52 104 62" />
            <path d="M 110 35 Q 120 52 110 69" />
          </g>
        )}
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
        {/* Beak: animates open/closed while speaking */}
        {speaking && beakOpen ? (
          <g>
            <polygon points="53,56 67,56 60,62" fill="#F59E0B" />
            <ellipse cx="60" cy="64" rx="5.5" ry="4.5" fill="#991B1B" />
            <polygon points="54,66 66,66 60,72" fill="#D97706" />
          </g>
        ) : (
          <polygon points="54,58 66,58 60,67" fill="#F59E0B" />
        )}
        {/* Smile / Happy arc */}
        {!speaking && (
          mood === 'celebrating' || mood === 'happy' ? (
            <path d="M 52 73 Q 60 81 68 73" stroke="#6D28D9" strokeWidth="3" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M 54 74 Q 60 78 66 74" stroke="#6D28D9" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          )
        )}
        {/* Wings: flap outward when flying or celebrating */}
        <ellipse
          cx="20"
          cy={isFlying || mood === 'celebrating' ? '48' : '68'}
          rx="11"
          ry="18"
          fill="#7C3AED"
          transform={isFlying || mood === 'celebrating' ? 'rotate(-42 20 48)' : 'rotate(10 20 68)'}
        />
        <ellipse
          cx="100"
          cy={isFlying || mood === 'celebrating' ? '48' : '68'}
          rx="11"
          ry="18"
          fill="#7C3AED"
          transform={isFlying || mood === 'celebrating' ? 'rotate(42 100 48)' : 'rotate(-10 100 68)'}
        />
        {/* Little feet */}
        <ellipse cx="47" cy="108" rx="8" ry="4" fill="#F59E0B" />
        <ellipse cx="73" cy="108" rx="8" ry="4" fill="#F59E0B" />
      </svg>
    </div>
  );

  return (
    <div className="flex items-center gap-3">
      {onTapOwl ? (
        <button
          type="button"
          onClick={onTapOwl}
          title="Tap Bridgie to make him fly to another perch!"
          aria-label="Tap Bridgie the Owl to make him fly to another perch"
          className="min-h-[64px] min-w-[64px] rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-300 cursor-pointer active:scale-95 transition-transform"
        >
          {owlSvg}
        </button>
      ) : (
        <div aria-hidden="true">{owlSvg}</div>
      )}
      {message && (
        <div className="bg-white/95 border-2 border-violet-200 rounded-2xl px-4 py-2.5 shadow-xs max-w-md">
          <p className="text-sm sm:text-base font-extrabold text-violet-950 leading-snug">{message}</p>
        </div>
      )}
    </div>
  );
};
