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
 * User-initiated French TTS hook optimized for real mobile devices (iOS Safari, iOS PWA, Android Chrome).
 *
 * Strategy:
 * 1. Primary: HTML5 <audio> streaming real French MP3 from `/api/v1/tts?text=...`
 *    (reliable across iOS Safari, standalone PWAs, Android Chrome, and WebViews without local voice packs,
 *    with Range/206 support and preserved `playbackRate`).
 * 2. Fallback: synchronous Web Speech API (`speechSynthesis`) when offline or if the server TTS endpoint fails.
 *    Avoids the mobile `touchend` -> silent `speak(' ')` -> `cancel()` -> `setTimeout` race that drops audio on iOS.
 * Never auto-plays audio on render to respect sensory predictability.
 */
export function useSpeech(silentMode: boolean, rate: number) {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [hasFrenchVoice, setHasFrenchVoice] = useState<boolean | null>(true);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rateRef = useRef<number>(rate);
  const activeTextRef = useRef<string | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const watchdogTimerRef = useRef<number | null>(null);
  const playSeqRef = useRef(0);

  rateRef.current = Math.min(1.5, Math.max(0.65, Number.isFinite(rate) ? rate : 0.85));

  const clearWatchdog = useCallback(() => {
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  const ensureAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasAudio = typeof Audio !== 'undefined';
    const hasSynth = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    setSupported(hasAudio || hasSynth);

    if (!hasSynth) {
      if (!hasAudio) setHasFrenchVoice(false);
      return;
    }

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        if (list.length > 0) {
          voicesRef.current = list;
          if (!hasAudio) {
            setHasFrenchVoice(list.some((v) => v.lang.toLowerCase().startsWith('fr')));
          }
        }
      } catch {
        // Ignore restricted WebView errors
      }
    };

    syncVoices();
    const prevHandler = synth.onvoiceschanged;
    synth.addEventListener?.('voiceschanged', syncVoices);
    if (!synth.addEventListener) {
      synth.onvoiceschanged = syncVoices;
    }
    const retryId = window.setTimeout(syncVoices, 400);

    return () => {
      window.clearTimeout(retryId);
      clearWatchdog();
      synth.removeEventListener?.('voiceschanged', syncVoices);
      if (!synth.addEventListener && synth.onvoiceschanged === syncVoices) {
        synth.onvoiceschanged = prevHandler ?? null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.onplaying = null;
        audioRef.current.onloadedmetadata = null;
      }
      try {
        synth.cancel();
      } catch {
        // ignore
      }
      activeUtteranceRef.current = null;
      activeTextRef.current = null;
    };
  }, [clearWatchdog]);

  const stop = useCallback(() => {
    playSeqRef.current += 1;
    clearWatchdog();
    activeTextRef.current = null;
    activeUtteranceRef.current = null;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingText(null);
  }, [clearWatchdog]);

  const speakViaWebSpeech = useCallback(
    (clean: string, seq: number): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
        return false;
      }
      const synth = window.speechSynthesis;
      try {
        if (synth.paused) synth.resume();
        // Cancel only if busy; do NOT defer with setTimeout so iOS keeps the user gesture token.
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }

        let voices = voicesRef.current;
        if (voices.length === 0) {
          voices = synth.getVoices();
          if (voices.length > 0) voicesRef.current = voices;
        }

        const utter = new SpeechSynthesisUtterance(clean);
        const frVoice = pickFrenchVoice(voices);
        if (frVoice) {
          utter.voice = frVoice;
          utter.lang = frVoice.lang.replace('_', '-');
        } else {
          utter.lang = 'fr-FR';
        }
        utter.rate = rateRef.current;
        utter.pitch = 1;
        utter.volume = 1;

        activeUtteranceRef.current = utter;
        activeTextRef.current = clean;
        setSpeakingText(clean);

        clearWatchdog();
        const maxDurationMs = Math.max(4000, Math.min(20000, Math.round((clean.length * 140) / rateRef.current)));
        watchdogTimerRef.current = window.setTimeout(() => {
          if (playSeqRef.current === seq) {
            activeUtteranceRef.current = null;
            activeTextRef.current = null;
            setSpeakingText(null);
          }
        }, maxDurationMs);

        utter.onend = () => {
          if (playSeqRef.current === seq) {
            clearWatchdog();
            activeUtteranceRef.current = null;
            activeTextRef.current = null;
            setSpeakingText(null);
          }
        };
        utter.onerror = (ev) => {
          if (playSeqRef.current !== seq) return;
          clearWatchdog();
          activeUtteranceRef.current = null;
          activeTextRef.current = null;
          setSpeakingText(null);
          const errType = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
          if (errType && errType !== 'canceled' && errType !== 'interrupted') {
            setVoiceNotice(
              'No se pudo reproducir el audio. En móvil, comprueba que el modo silencio físico esté desactivado.'
            );
          }
        };

        synth.speak(utter);
        if (synth.paused) synth.resume();
        return true;
      } catch {
        return false;
      }
    },
    [clearWatchdog]
  );

  const speak = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (silentMode || !clean) return;

      const seq = playSeqRef.current + 1;
      playSeqRef.current = seq;
      setVoiceNotice(null);
      clearWatchdog();

      // Stop any ongoing Web Speech playback before starting MP3
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
          }
        } catch {
          // ignore
        }
      }

      const audio = ensureAudio();
      if (audio) {
        const clampedRate = rateRef.current;
        const url = `/api/v1/tts?text=${encodeURIComponent(clean)}`;
        let fellBack = false;

        const fallbackToSynth = () => {
          if (fellBack || playSeqRef.current !== seq) return;
          fellBack = true;
          clearWatchdog();
          const ok = speakViaWebSpeech(clean, seq);
          if (!ok && playSeqRef.current === seq) {
            setSpeakingText(null);
            activeTextRef.current = null;
            setVoiceNotice(
              'No se pudo reproducir el audio. Comprueba tu conexión y que el modo silencio físico esté desactivado.'
            );
          }
        };

        try {
          audio.pause();
          audio.playbackRate = clampedRate;
          audio.defaultPlaybackRate = clampedRate;

          audio.onloadedmetadata = () => {
            if (playSeqRef.current === seq) {
              audio.playbackRate = rateRef.current;
            }
          };
          audio.onplaying = () => {
            if (playSeqRef.current === seq) {
              audio.playbackRate = rateRef.current;
              setSpeakingText(clean);
            }
          };
          audio.onended = () => {
            if (playSeqRef.current === seq) {
              clearWatchdog();
              activeTextRef.current = null;
              setSpeakingText(null);
            }
          };
          audio.onerror = () => {
            fallbackToSynth();
          };

          // Reusing the same src avoids a redundant reload on repeated taps of the same phrase
          const nextSrc = new URL(url, window.location.origin).href;
          if (audio.src !== nextSrc) {
            audio.src = url;
          } else {
            try {
              audio.currentTime = 0;
            } catch {
              // ignore if not yet seekable
            }
          }

          activeTextRef.current = clean;
          setSpeakingText(clean);

          const maxDurationMs = Math.max(6000, Math.min(25000, Math.round((clean.length * 160) / clampedRate)));
          watchdogTimerRef.current = window.setTimeout(() => {
            if (playSeqRef.current === seq) {
              activeTextRef.current = null;
              setSpeakingText(null);
            }
          }, maxDurationMs);

          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              fallbackToSynth();
            });
          }
          return;
        } catch {
          fallbackToSynth();
          return;
        }
      }

      if (!speakViaWebSpeech(clean, seq)) {
        setVoiceNotice('Audio no disponible en este navegador. Usa la pronunciación IPA como apoyo.');
      }
    },
    [silentMode, clearWatchdog, ensureAudio, speakViaWebSpeech]
  );

  // Keep playbackRate synced immediately if the user changes speed chip while audio is loaded
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rateRef.current;
    }
  }, [rate]);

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
