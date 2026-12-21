import { useCallback } from 'react';

type WebkitWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as WebkitWindow;
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

/**
 * Unlocks/resumes the shared Web Audio context synchronously inside a user gesture
 * (required on iOS Safari before playing a chime after an async API check).
 */
function primeAudioContext(silentMode: boolean): AudioContext | null {
  if (silentMode) return null;
  try {
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Gentle, calm success chime (Atelier Crème & Or) using Web Audio API.
 * Zero external audio files, respects `silentMode`, and works reliably on mobile when primed on click.
 */
export function useFeedbackSound(silentMode: boolean) {
  const unlockAudio = useCallback(() => {
    primeAudioContext(silentMode);
  }, [silentMode]);

  const playSuccess = useCallback(() => {
    const ctx = primeAudioContext(silentMode);
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Soft ascending major interval (E5 -> A5) with warm sine tone and gentle decay
      const notes = [
        { freq: 587.33, start: 0, duration: 0.16, peak: 0.085 }, // D5
        { freq: 880.0, start: 0.09, duration: 0.28, peak: 0.095 }, // A5
      ];

      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.peak, now + n.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.duration + 0.02);
      }
    } catch {
      // Ignore audio synthesis errors on restricted WebViews
    }
  }, [silentMode]);

  return { unlockAudio, playSuccess };
}
