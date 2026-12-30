import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, Keyboard, RotateCcw } from 'lucide-react';
import {
  DEFAULT_KEY_BINDINGS,
  KEYBOARD_ACTION_LABELS,
  normalizeKeyToken,
} from '../game/data';
import type { KeyBindings, KeyboardAction } from '../game/types';

interface KeyboardSettingsScreenProps {
  keyBindings: KeyBindings;
  onSaveKeyBindings: (next: KeyBindings) => void;
  onContinueToArena: () => void;
  onBack: () => void;
}

export const KeyboardSettingsScreen: React.FC<KeyboardSettingsScreenProps> = ({
  keyBindings,
  onSaveKeyBindings,
  onContinueToArena,
  onBack,
}) => {
  const [listening, setListening] = useState<KeyboardAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!listening) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const token = normalizeKeyToken(e);
      const duplicate = (Object.entries(keyBindings) as [KeyboardAction, string][]).find(
        ([act, bound]) => act !== listening && bound === token,
      );
      if (duplicate) {
        setNotice(`"${token}" is already bound to ${KEYBOARD_ACTION_LABELS.find((i) => i.action === duplicate[0])?.label}`);
        setListening(null);
        return;
      }
      onSaveKeyBindings({ ...keyBindings, [listening]: token });
      setNotice(`Bound to ${token}`);
      setListening(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listening, keyBindings, onSaveKeyBindings]);

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between bg-[#050914]/92">
      <header className="flex items-center justify-between px-4 md:px-6 pt-3 pb-2.5 border-b border-[#D4A037]/25">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to control editor"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/30 bg-[#0B1325] text-[#F4EFE6]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="text-center">
          <h1 className="font-display text-lg font-bold tracking-[0.12em] text-[#F3C860] leading-none">
            KEYBOARD SETTINGS
          </h1>
          <p className="mt-1 text-[11px] text-[#CBD5E1]">
            PC & laptop key bindings · Click a key to rebind
          </p>
        </div>

        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4A037]/25 bg-[#0B1325] text-[#F3C860]">
          <Keyboard className="h-4 w-4" />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar flex items-center justify-center p-4">
        <div className="w-full max-w-[720px] space-y-3">
          {notice && (
            <div className="rounded-lg border border-[#D4A037]/45 bg-[#12203D] px-3 py-1.5 text-center text-xs font-medium text-[#F3C860]">
              {notice}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {KEYBOARD_ACTION_LABELS.map(({ action, label }) => {
              const isListening = listening === action;
              return (
                <div
                  key={action}
                  className="flex items-center justify-between rounded-xl border border-white/12 bg-[#0B1325]/92 px-3.5 py-2.5"
                >
                  <span className="text-xs md:text-sm font-semibold text-[#E2E8F0]">{label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setListening(isListening ? null : action);
                    }}
                    className={`min-w-[84px] rounded-lg border px-3 py-1 font-mono-num text-xs font-bold transition-colors ${
                      isListening
                        ? 'border-[#F3C860] bg-[#D4A037] text-[#050914]'
                        : 'border-[#D4A037]/40 bg-[#13213D] text-[#F3C860] hover:border-[#F3C860]'
                    }`}
                  >
                    {isListening ? 'Press...' : keyBindings[action]}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-center gap-3 px-4 md:px-6 py-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => {
            onSaveKeyBindings({ ...DEFAULT_KEY_BINDINGS });
            setListening(null);
            setNotice('Default keys restored');
          }}
          className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0F1B33] px-5 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:border-[#D4A037]/45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restore Default Keys
        </button>

        <button
          type="button"
          onClick={onContinueToArena}
          className="gold-btn rounded-xl py-2.5 px-7 flex items-center gap-2 font-athletic text-xl font-extrabold tracking-widest uppercase"
        >
          Enter Tournament
          <ArrowRight className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
};
