import { useCallback, useEffect, useRef, useState } from 'react';

function pickFrenchVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const frVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('fr'));
  if (frVoices.length === 0) return undefined;

  const score = (v: SpeechSynthesisVoice): number => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    const name = v.name.toLowerCase();
    let s = 0;
    if (lang === 'fr-fr') s += 50;
    else if (lang.startsWith('fr-')) s += 25;
    if (v.localService) s += 10;
    if (name.includes('enhanced') || name.includes('premium') || name.includes('natural')) s += 18;
    if (name.includes('google') && lang === 'fr-fr') s += 15;
    if (name.includes('amelie') || name.includes('thomas') || name.includes('audrey') || name.includes('aurelie')) {
      s += 12;
    }
    if (name.includes('compact')) s -= 8;
    return s;
  };

  return [...frVoices].sort((a, b) => score(b) - score(a))[0];
}

/**
 * User-initiated French TTS hook optimized for mobile browsers (iOS Safari, Android Chrome, PWA).
 * - Loads voices asynchronously via `voiceschanged`
 * - One-time iOS silent unlock on first user interaction (`touchend` / `click`)
 * - Keeps active utterance in a ref to prevent mobile GC cutting playback silently
 * - Only calls `cancel()` when interrupting active speech, with a short gap to avoid cancel+speak races
 * - Resumes paused engines (Android Chrome after backgrounding)
 * - Clears stuck playback state with a safety watchdog timer
 * - Never auto-plays audio on render to respect sensory predictability
 */
export function useSpeech(silentMode: boolean, rate: number) {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const [hasFrenchVoice, setHasFrenchVoice] = useState<boolean | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const gestureUnlockedRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const canSpeak =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';
    setSupported(canSpeak);
    if (!canSpeak) {
      setHasFrenchVoice(false);
      return;
    }

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        if (list.length > 0) {
          voicesRef.current = list;
          setHasFrenchVoice(list.some((v) => v.lang.toLowerCase().startsWith('fr')));
        }
      } catch {
        // Ignore transient voice enumeration errors on restricted WebViews
      }
    };

    syncVoices();
    const prevHandler = synth.onvoiceschanged;
    synth.addEventListener?.('voiceschanged', syncVoices);
    if (!synth.addEventListener) {
      synth.onvoiceschanged = syncVoices;
    }

    // Some mobile browsers populate voices lazily shortly after load
    const retryId = window.setTimeout(syncVoices, 350);

    // iOS Safari: unlock speech engine on the very first user interaction
    const unlock = () => {
      if (gestureUnlockedRef.current || synth.speaking || synth.pending) return;
      gestureUnlockedRef.current = true;
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        synth.speak(u);
      } catch {
        // ignore
      }
    };
    window.addEventListener('touchend', unlock, { once: true, passive: true });
    window.addEventListener('click', unlock, { once: true });

    return () => {
      window.clearTimeout(retryId);
      clearTimers();
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
      synth.removeEventListener?.('voiceschanged', syncVoices);
      if (!synth.addEventListener && synth.onvoiceschanged === syncVoices) {
        synth.onvoiceschanged = prevHandler ?? null;
      }
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      activeUtteranceRef.current = null;
    };
  }, [clearTimers]);

  const stop = useCallback(() => {
    clearTimers();
    activeUtteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingText(null);
  }, [clearTimers]);

  const speak = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (silentMode || !clean) return;
      if (!supported || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceNotice('Tu navegador no admite lectura en voz alta. Puedes seguir usando la guía IPA.');
        return;
      }

      const synth = window.speechSynthesis;
      setVoiceNotice(null);
      clearTimers();

      const startSpeaking = () => {
        try {
          if (synth.paused) {
            synth.resume();
          }

          let voices = voicesRef.current;
          if (voices.length === 0) {
            voices = synth.getVoices();
            if (voices.length > 0) {
              voicesRef.current = voices;
              setHasFrenchVoice(voices.some((v) => v.lang.toLowerCase().startsWith('fr')));
            }
          }

          const utter = new SpeechSynthesisUtterance(clean);
          const frVoice = pickFrenchVoice(voices);
          if (frVoice) {
            utter.voice = frVoice;
            utter.lang = frVoice.lang.replace('_', '-');
          } else {
            utter.lang = 'fr-FR';
            if (voices.length > 0) {
              setVoiceNotice(
                'No se encontró voz en francés instalada en este dispositivo; se usa la voz predeterminada.'
              );
            }
          }

          const clampedRate = Math.min(1.5, Math.max(0.65, Number.isFinite(rate) ? rate : 0.85));
          utter.rate = clampedRate;
          utter.pitch = 1;
          utter.volume = 1;

          activeUtteranceRef.current = utter;
          setSpeakingText(clean);

          const maxDurationMs = Math.max(4000, Math.min(20000, Math.round((clean.length * 140) / clampedRate)));
          watchdogTimerRef.current = window.setTimeout(() => {
            if (activeUtteranceRef.current === utter) {
              activeUtteranceRef.current = null;
              setSpeakingText(null);
            }
          }, maxDurationMs);

          utter.onstart = () => {
            if (activeUtteranceRef.current === utter) {
              setSpeakingText(clean);
            }
          };

          utter.onend = () => {
            clearTimers();
            if (activeUtteranceRef.current === utter) {
              activeUtteranceRef.current = null;
              setSpeakingText(null);
            }
          };

          utter.onerror = (ev) => {
            clearTimers();
            if (activeUtteranceRef.current === utter) {
              activeUtteranceRef.current = null;
              setSpeakingText(null);
            }
            const errType = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
            if (errType && errType !== 'canceled' && errType !== 'interrupted') {
              setVoiceNotice(
                'No se pudo reproducir el audio. En móvil, comprueba que el modo silencio físico esté desactivado.'
              );
            }
          };

          gestureUnlockedRef.current = true;
          synth.speak(utter);

          // Android Chrome sometimes remains paused immediately after speak()
          if (synth.paused) {
            synth.resume();
          }
        } catch {
          clearTimers();
          activeUtteranceRef.current = null;
          setSpeakingText(null);
          setVoiceNotice('Audio no disponible en este navegador. Usa la pronunciación IPA como apoyo.');
        }
      };

      const isBusy = synth.speaking || synth.pending;
      if (isBusy) {
        try {
          synth.cancel();
        } catch {
          // ignore
        }
        // Small gap prevents Android Chrome & iOS Safari from silently dropping back-to-back speak()
        pendingTimerRef.current = window.setTimeout(() => {
          pendingTimerRef.current = null;
          startSpeaking();
        }, 65);
      } else {
        // Call synchronously inside user gesture on first tap (required on iOS Safari)
        startSpeaking();
      }
    },
    [silentMode, supported, rate, clearTimers]
  );

  const clearNotice = useCallback(() => setVoiceNotice(null), []);

  return {
    speak,
    stop,
    speakingText,
    isSpeaking: Boolean(speakingText),
    supported,
    hasFrenchVoice,
    voiceNotice,
    clearNotice,
  };
}
