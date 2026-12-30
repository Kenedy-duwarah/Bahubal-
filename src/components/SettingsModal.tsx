import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import type { AudioSettings, ColorGradeMode } from '../game/types';

interface SettingsModalProps {
  audio: AudioSettings;
  colorGrade: ColorGradeMode;
  onChange: (next: AudioSettings) => void;
  onColorGradeChange: (next: ColorGradeMode) => void;
  onClose: () => void;
}

const COLOR_GRADES: { id: ColorGradeMode; label: string }[] = [
  { id: 'leica_daylight', label: '35mm Daylight' },
  { id: 'cinema_warm', label: 'Cinema Warm' },
  { id: 'golden_epic', label: 'Golden Epic' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  audio,
  colorGrade,
  onChange,
  onColorGradeChange,
  onClose,
}) => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-[#040812]/82">
      <div className="w-full max-w-[360px] rounded-2xl border border-[#D4A037]/45 bg-[#0B1325] p-5 shadow-2xl anim-fade-up">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h2 className="font-display text-lg font-bold tracking-wider text-[#F3C860]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#E2E8F0] hover:border-[#D4A037]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[#CBD5E1] mb-2">
              <span>Color Grading</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {COLOR_GRADES.map((mode) => {
                const active = colorGrade === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onColorGradeChange(mode.id)}
                    className={`rounded-lg border px-2 py-2 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'border-[#F3C860] bg-[#D4A037]/20 text-[#F3C860]'
                        : 'border-white/12 bg-white/5 text-[#CBD5E1] hover:border-white/25'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-[#CBD5E1] mb-2">
              <span>Music Volume</span>
              <span className="font-mono-num text-[#F3C860]">{Math.round(audio.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.musicVolume}
              onChange={(e) => onChange({ ...audio, musicVolume: Number(e.target.value) })}
              className="gold-slider w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-[#CBD5E1] mb-2">
              <span>Sound Effects</span>
              <span className="font-mono-num text-[#F3C860]">{Math.round(audio.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audio.sfxVolume}
              onChange={(e) => onChange({ ...audio, sfxVolume: Number(e.target.value) })}
              className="gold-slider w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => onChange({ ...audio, muted: !audio.muted })}
            className={`w-full flex items-center justify-center gap-2 rounded-xl border py-2.5 px-4 text-sm font-semibold transition-colors ${
              audio.muted
                ? 'border-red-400/50 bg-red-950/50 text-red-200'
                : 'border-[#D4A037]/40 bg-[#13203B] text-[#F4EFE6]'
            }`}
          >
            {audio.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {audio.muted ? 'Audio Muted' : 'Audio On'}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="gold-btn mt-5 w-full rounded-xl py-2.5 px-4 font-athletic text-lg font-bold tracking-wider uppercase"
        >
          Done
        </button>
      </div>
    </div>
  );
};
