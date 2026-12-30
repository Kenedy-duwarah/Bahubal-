import React, { useEffect, useState } from 'react';
import { createBahubalLoadingManager } from '../game/modelLoader';

interface LoadingScreenProps {
  onLoaded: () => void;
}

const LOADING_MESSAGES = [
  'Building sunset rooftop arena...',
  'Preparing 10 Indian fighters...',
  'Loading fighting styles & poses...',
  'Initializing active power effects...',
  'Ready for battle',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onLoaded }) => {
  const [progress, setProgress] = useState(0);
  const [statusIndex, setStatusIndex] = useState(0);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const manager = createBahubalLoadingManager((ratio) => {
      if (ratio >= 1) setStatusIndex(4);
    });
    manager.onLoad?.();

    let current = 0;
    const interval = window.setInterval(() => {
      const step = current < 40 ? 4.5 : current < 82 ? 3.2 : 5.0;
      current = Math.min(100, current + step);
      setProgress(Math.round(current));
      setStatusIndex(Math.min(4, Math.floor((current / 100) * 4.99)));

      if (current >= 100) {
        window.clearInterval(interval);
        window.setTimeout(() => {
          setExiting(true);
          window.setTimeout(() => {
            onLoaded();
          }, 400);
        }, 300);
      }
    }, 65);

    return () => {
      window.clearInterval(interval);
    };
  }, [onLoaded]);

  return (
    <div
      className={`absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-10 transition-opacity duration-400 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#060B18]/86 via-[#060B18]/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050914]/95 via-[#050914]/60 to-transparent" />

      {/* Centered wide title */}
      <div className="relative z-10 pt-2 text-center anim-fade-up">
        <p className="text-[11px] md:text-xs font-semibold tracking-[0.38em] text-[#F3C860] uppercase">
          The Ultimate Fighting Game
        </p>
        <h1 className="mt-1 font-display text-[clamp(2.6rem,7vw,5rem)] font-extrabold leading-none tracking-[0.16em] text-[#F8F1E1] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
          BAHUBAL
        </h1>
        <p className="mt-2 text-xs md:text-sm tracking-[0.24em] text-[#E2E8F0]/90">
          Fight. Win. Be the Legend.
        </p>
      </div>

      {/* Wide centered progress bar */}
      <div className="relative z-10 mx-auto w-full max-w-[540px] pb-1 anim-fade-up">
        <div className="flex items-end justify-between mb-2">
          <span className="text-xs font-medium text-[#CBD5E1]">{LOADING_MESSAGES[statusIndex]}</span>
          <span className="font-mono-num text-sm font-bold text-[#F3C860]">{progress}%</span>
        </div>
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#13203B]/90 border border-[#D4A037]/35">
          <div
            className="h-full rounded-full transition-[width] duration-75 ease-out"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #A6761C 0%, #D4A037 50%, #F9DF8C 100%)',
              boxShadow: '0 0 16px rgba(243, 200, 96, 0.78)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
