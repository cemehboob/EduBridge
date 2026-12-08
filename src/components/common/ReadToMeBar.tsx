import React, { useState } from 'react';
import { Volume2, Play, Pause, RotateCcw } from 'lucide-react';
import { SpeechService } from '../../services/speechService';

interface Props {
  text: string;
  label?: string;
  defaultRate?: number;
  largeTargets?: boolean;
}

/**
 * Accessible "Read to Me" spoken guidance control (Play / Pause / Replay / Speed + Text Alternative).
 * Uses minimum 48x48px touch targets when largeTargets is enabled (Little Explorers Ages 5-8).
 */
export const ReadToMeBar: React.FC<Props> = ({
  text,
  label = 'Read to Me',
  defaultRate = 0.9,
  largeTargets = true
}) => {
  const [status, setStatus] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [rate, setRate] = useState<number>(defaultRate);

  const btnSize = largeTargets ? 'min-w-[48px] min-h-[48px] px-3.5 py-2.5 text-sm' : 'px-3 py-1.5 text-xs';

  const handlePlay = () => {
    if (status === 'paused') {
      SpeechService.resumeSpeaking();
      setStatus('speaking');
      return;
    }
    setStatus('speaking');
    SpeechService.speak(
      text,
      'en-US',
      () => setStatus('speaking'),
      () => setStatus('idle')
    );
  };

  const handlePause = () => {
    SpeechService.pauseSpeaking();
    setStatus('paused');
  };

  const handleReplay = () => {
    SpeechService.stopSpeaking();
    setStatus('speaking');
    SpeechService.speak(
      text,
      'en-US',
      () => setStatus('speaking'),
      () => setStatus('idle')
    );
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 border-2 border-amber-200 px-3.5 py-2.5"
      role="region"
      aria-label={label}
    >
      <div className="flex items-center gap-1.5 font-extrabold text-amber-900 text-xs sm:text-sm mr-1">
        <Volume2 className="w-4 h-4 text-amber-600" />
        <span>{label}</span>
      </div>

      {status !== 'speaking' ? (
        <button
          type="button"
          onClick={handlePlay}
          aria-label="Play spoken guidance"
          className={`${btnSize} rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition`}
        >
          <Play className="w-4 h-4" />
          <span>{status === 'paused' ? 'Resume' : 'Listen'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePause}
          aria-label="Pause spoken guidance"
          className={`${btnSize} rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition`}
        >
          <Pause className="w-4 h-4" />
          <span>Pause</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleReplay}
        aria-label="Replay spoken guidance"
        className={`${btnSize} rounded-xl bg-white border border-amber-300 text-amber-900 font-bold flex items-center gap-1 cursor-pointer hover:bg-amber-100`}
      >
        <RotateCcw className="w-4 h-4" />
        <span>Replay</span>
      </button>

      <select
        aria-label="Reading speed"
        value={rate}
        onChange={e => setRate(Number(e.target.value))}
        className="min-h-[48px] rounded-xl border border-amber-300 bg-white px-2.5 text-xs font-bold text-amber-950"
      >
        <option value={0.82}>Calm (0.82x)</option>
        <option value={0.9}>Gentle (0.90x)</option>
        <option value={1.0}>Normal (1.0x)</option>
      </select>
    </div>
  );
};
