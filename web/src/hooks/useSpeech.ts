import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * User-initiated French TTS hook using the browser Web Speech API.
 * Includes mobile fixes (iOS Safari / Chrome Android):
 *  - voices load asynchronously (listen to `voiceschanged`)
 *  - only cancel() when something is actually playing (cancel+speak in the same tick drops audio on mobile)
 *  - resume() a paused engine (Chrome Android pauses after backgrounding)
 *  - one-time "unlock" with a silent utterance on the first user tap (iOS)
 *  - keep a reference to the utterance so it is not garbage-collected mid-speech
 */
export function useSpeech(silentMode: boolean, rate: number) {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const unlockedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSupported(true);
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);

    // iOS: unlock speech engine on the very first user interaction
    const unlock = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;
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
      synth.removeEventListener?.('voiceschanged', loadVoices);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('click', unlock);
    };
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingText(null);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (silentMode || !supported || !text.trim()) return;
      const synth = window.speechSynthesis;

      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
      if (synth.paused) {
        synth.resume();
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = rate;
      utter.volume = 1;

      const voices = voicesRef.current.length ? voicesRef.current : synth.getVoices();
      const frVoice =
        voices.find((v) => v.lang.toLowerCase().replace('_', '-') === 'fr-fr') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
      if (frVoice) {
        utter.voice = frVoice;
      }

      utter.onstart = () => setSpeakingText(text);
      utter.onend = () => setSpeakingText(null);
      utter.onerror = () => setSpeakingText(null);

      utterRef.current = utter;
      synth.speak(utter);
    },
    [silentMode, supported, rate]
  );

  return { speak, stop, speakingText, supported };
}
